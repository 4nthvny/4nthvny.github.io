---
title: "Detection Engineering: NemesIIS"
subtitle: "Detecting NemesIIS (CVE-2026-142748): Two Rules That Actually Matter"
image: /assets/images/writeups/nemesiis/cover.jpg
date: 2026-12-11
permalink: /writeups/projects/detection-engineering/nemesiis/
toc_headings: "h2"
---

## Why I looked at this

So NemesIIS has been out for a few days now and has had the internet shook. It's basically an unauthenticated RCE in IIS + ASP.NET Framework 4.x: one GET request and you have code running inside the IIS worker. So I spun up an unpatched Server 2022 / IIS 10 / ASP.NET 4.8 box in my lab, ran two public exploits I found on github against it (dinosn’s `poc.py` and `iis2shell`), observed the telemetry I saw and wrote some detections on it.

I ended up with two rules I think are the ones that matter for this specific exploit plus some extras that I thought could be useful. Everything is in the repo: https://github.com/4nthvny/NemesIIS-CVE-2026-142748

## What the exploit actually does

Essentially, the whole chain is one request:

1. **The request.** The URL path carries a VB.NET payload (written with typographic quotes
`“ ”` and the U+2028 line separator), a traversal chain of `/.../` segments (Windows trims
trailing dots, so `...` acts like `..`), and the real path of a stock `.aspx` page sitting
in the WinSxS component store.
2. **The carrier page.** ASP.NET resolves the URL to that WinSxS page, a real Microsoft file
that nothing ever serves, and w3wp.exe reads it.
3. **Code generation.** ASP.NET turns the page into VB source to compile it. The request path
lands inside an `#ExternalSource` line directive, and the fancy quotes / U+2028 break out of
it, so the payload becomes code.
4. **Compilation.** w3wp.exe starts `vbc.exe` to build `App_Web_*.dll`.
5. **Execution.** w3wp loads the DLL and the payload’s `Shared Sub New` runs inside w3wp as
`IIS APPPOOL\DefaultAppPool`. Not SYSTEM, but that account has `SeImpersonatePrivilege`, so
a potato probably gets you the rest of the way.

Here is iis2shell doing exactly that:

![iis2shell running whoami as the app pool](/assets/images/writeups/nemesiis/iis2shell-whoami.png)

There are a bunch of places you could detect this (w3wp spawning vbc, w3wp spawning cmd,
Defender’s signature), but most of those are generic webshell detections. The two below are
specific to NemesIIS and fire before any command ever runs.

## Rule 1: the request in the IIS log

This is the one I noticed and made first since it uses default telemetry. IIS writes every
request to the W3C log out of the box, and the NemesIIS request is impossible to miss: a WinSxS
path and a `...` traversal in the URL. No normal site has either.

![The exploit requests in the IIS log](/assets/images/writeups/nemesiis/iis-log.png)

*Brute-forcing the carrier version: two versions that don't exist (404), then 15806.0, which does, and the 200 is code execution.*

```yaml
detection:
    selection_carrier:
        cs-uri-stem|contains|all:
            - '/WinSxS/'
            - '.aspx/'
    selection_traversal:
        cs-uri-stem|contains:
            - '/.../'
            - '\..\'
    selection_payload:
        # The VB the exploit injects; IIS logs spaces in the path as "+"
        cs-uri-stem|contains|all:
            - 'Shared+Sub+New'
            - 'HttpContext.Current'
    condition: (selection_carrier and selection_traversal) or selection_payload
```

I then converted to EQL and then did some replay testing against the lab logs: it matched **164 of 164** exploit requests on the first run and **78 of 78** on the second. The lab only had a few dozen normal requests, so "zero false positives" there doesn't say much; the real argument is that no legit site serves pages out of WinSxS or uses `/.../` in a path.

```eql
any where
  (url.path : "*/WinSxS/*" and url.path : "*.aspx/*" and
   url.path like~ ("*/.../*", "*\\..\\*")) or
  (url.path : "*Shared+Sub+New*" and url.path : "*HttpContext.Current*")
```

`url.path` is where ECS (and Elastic's IIS integration) puts the W3C `cs-uri-stem` column; if
you query the raw log fields instead, swap it back. Either way, check that your pipeline keeps the raw
path: if it normalizes the URL and collapses the `/.../` segments, the traversal part won't match.
Same idea for the payload half: `Shared+Sub+New` relies on IIS logging spaces as `+`. If your
pipeline URL-decodes the path, they come back as real spaces and that half won't match, but the
WinSxS + traversal half doesn't depend on it, and that's the half that caught every exploit request
in the lab.

## Rule 2: w3wp reading a page out of WinSxS

The carrier read is the most specific signal in the whole chain. w3wp.exe has no reason to ever
read an `.aspx` from `C:\Windows\WinSxS`, so due to that anomaly, I rated this one critical on its own.

```yaml
detection:
    selection:
        EventID: 4663
        ProcessName|endswith: '\w3wp.exe'
        ObjectName|contains: '\Windows\WinSxS\'
        ObjectName|endswith: '.aspx'
        AccessList|contains: '%%4416'   # ReadData
    condition: selection
```

And as EQL:

```eql
any where winlog.channel : "Security" and event.code : "4663" and
  process.executable : "*\\w3wp.exe" and
  winlog.event_data.ObjectName : "*\\Windows\\WinSxS\\*.aspx" and
  winlog.event_data.AccessList : "*%%4416*"
```

![Security 4663: w3wp.exe reading the WinSxS default.aspx](/assets/images/writeups/nemesiis/ss3.png)

The catch is it needs setup since Windows doesn’t audit this by default. You need File System
auditing on, and a read SACL on the carrier pages. So you could do something like:

```powershell
auditpol /set /subcategory:"File System" /success:enable

$everyone = New-Object Security.Principal.SecurityIdentifier("S-1-1-0")
Get-ChildItem C:\Windows\WinSxS -Directory |
  Where-Object Name -match 'aspnet_webadmin|p\.\.ccess-web\.resources|ram-site-' |
  ForEach-Object { Get-ChildItem $_.FullName -Filter *.aspx } |
  ForEach-Object {
    $sec = New-Object Security.AccessControl.FileSecurity
    $sec.AddAuditRule((New-Object Security.AccessControl.FileSystemAuditRule($everyone, "ReadData", "Success")))
    $_.SetAccessControl($sec)
  }
```

![Auditing entry on the carrier page: Everyone, Read data, Success](/assets/images/writeups/nemesiis/ss4.png)

*The audit entry on the webadmin carrier's `default.aspx` (Properties → Security → Advanced → Auditing).*

In the lab it caught **all 18** carrier reads across two successful runs and ignored me reading
the same file with PowerShell, since it’s scoped to w3wp.

## The PSWA surprise

Most writeups (including the Huntress rules) only talk about the ASP.NET Web Administration
`default.aspx` carrier. But, dinosn’s poc.py brute-forces a whole list: webadmin across x86, amd64 and arm64, PowerShell Web Access’s `logon.aspx`, and the Server Essentials Remote Web Access pages.

So I blocked just the webadmin carrier and ran poc.py again:

![poc.py working through carrier candidates](/assets/images/writeups/nemesiis/ss5.png)

![poc.py hitting PSWA logon.aspx: 200 and the RCE marker](/assets/images/writeups/nemesiis/ss5-5.png)

Full RCE through PSWA’s `logon.aspx`, on a box where **PSWA isn’t even installed**. However, Windows keeps the feature’s files staged in WinSxS, and that’s all the exploit needs.

The other weird thing was that since ASP.NET compiles a folder in one batch, w3wp read every page in the PSWA folder for that one request (`logon.aspx`, `console.aspx`, `error.aspx`,
`logout.aspx`…), so you get six 4663s per hit. Rule 2 matches on any `.aspx` under WinSxS, so
it caught all of them.

![Six 4663s in the same second](/assets/images/writeups/nemesiis/ss6.png)

![The six PSWA pages w3wp read for one request](/assets/images/writeups/nemesiis/ss6-5.png)

## Bonus: blocking it without the patch

The real fix is the 2026-12-08 update, but sometimes you can’t patch right away, and a
broken website is a risk. So I also wrote `Mitigate-NemesIIS.ps1`, which uses IIS Request
Filtering to refuse the exploit’s request shape before ASP.NET ever sees it: no non-ASCII in
URLs, and deny `WinSxS`, `...`, `\..` and the cookieless-token variants. Any one of those layers
stopped both PoCs that I tested, on its own.

It backs up the IIS config first, checks your pages before and after, and rolls itself back if
one of them stops answering the same way:

```powershell
.\Mitigate-NemesIIS.ps1 -Url http://localhost/
```

![Mitigate-NemesIIS.ps1 output](/assets/images/writeups/nemesiis/mitigation.png)

![iis2shell failing after the mitigation](/assets/images/writeups/nemesiis/iis2shell-blocked.png)

Overall this was a really fun one to dig into, and I think I’ll plan to do more things like this. Especially with the amount of CVEs coming out, what better way to get more det eng reps in than to uh idk? Write detections. I do wanna make this into a series, just to practice and what not. 

## Some Things I Referenced

- https://github.com/4nthvny/NemesIIS-CVE-2026-142748
- https://github.com/dinosn/CVE-2026-142748
- https://www.huntress.com/blog/nemesiis-exploitation-iis-aspnet


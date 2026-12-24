// Shiki transformer for terminal blocks tagged bash/sh/shell.
// Write-ups paste commands and their output into the same block, and the bash
// grammar colors every line as if it were a command. This keeps highlighting on
// prompt and command lines and renders output lines as plain text.

const LANGS = new Set(['bash', 'sh', 'shell', 'zsh', 'shellsession', 'console']);

// Interactive prompts: user@host:path$, [user@host dir]$, -bash-5.1$, sh-4.2#,
// Evil-WinRM / PowerShell / cmd, msf, meterpreter, sqlite, mysql, smbclient, ftp, bare $ or #.
const PROMPT = new RegExp(
  '^(' +
    [
      String.raw`\S+@[\w.-]+:[^\s$#%]*\s?[$#%]`,
      String.raw`\[\S+@\S+[^\]]*\][$#]`,
      String.raw`-?bash-[\d.]+[$#]`,
      String.raw`sh-[\d.]+[$#]`,
      String.raw`\*Evil-WinRM\* PS [^>]*>`,
      String.raw`PS [A-Za-z]:\\[^>]*>`,
      String.raw`[A-Za-z]:\\[^>]*>`,
      String.raw`msf\d?( \S+)? >`,
      String.raw`meterpreter >`,
      String.raw`(sqlite|mysql|MariaDB \[[^\]]*\]|ftp)>`,
      String.raw`smb: \\\S*>`,
      String.raw`[$#]`,
    ].join('|') +
    String.raw`)(\s|$)`,
);

const COMMANDS = new Set(
  `nmap curl wget python python2 python3 nc ncat netcat nxc netexec crackmapexec echo printf cat less head tail
  smbclient smbmap rpcclient enum4linux enum4linux-ng ldapsearch ldapdomaindump sudo su ssh scp sftp ssh-keygen
  telnet ftp hashcat john zip2john keepass2john ssh2john gpp-decrypt hashid gobuster ffuf feroxbuster dirsearch
  wfuzz nikto whatweb sqlmap searchsploit msfconsole msfvenom responder evil-winrm impacket-psexec impacket-wmiexec
  impacket-smbexec impacket-secretsdump impacket-getuserspns impacket-getnpusers impacket-smbserver kerbrute
  bloodhound-python certipy certipy-ad hydra finger-user-enum.pl lxc lxd cd ls ll pwd id whoami hostname uname
  chmod chown cp mv rm mkdir touch ln find grep egrep awk sed sort uniq cut tr wc xxd strings file base64 tee
  unzip zip tar gzip gunzip 7z git git-dumper sqlite3 mysql psql export source alias unset env set read exit
  if then elif else fi for while until do done case esac function return sleep kill pkill ps top netstat ss
  ip ifconfig ping steghide exiftool binwalk identify convert keepassxc puttygen vncviewer xfreerdp rdesktop
  gcc make docker systemctl service crontab openssl socat chisel rlwrap stty fg bg nano vim vi bash sh zsh
  utmpdump last lastlog journalctl type dir copy del powershell certutil iwr wget.exe reg net icacls
  put get mget mput setpassword listusers adduser USER PASS LIST RETR QUIT`.split(/\s+/),
);

function classify(code) {
  const lines = code.split('\n');
  // A whole script pasted as a block: keep it all highlighted.
  if (/^\s*#!/.test(lines[0] ?? '')) return lines.map(() => true);
  const isCmd = [];
  let continuation = false; // previous command line ended with a backslash
  let heredoc = null; // terminator we are waiting for
  let quote = null; // an open quote carried from a command line
  let script = false; // a script printed with cat: highlight until the next prompt
  for (const raw of lines) {
    const line = raw.trim();
    if (/^#!/.test(line)) script = true;
    else if (script && PROMPT.test(line) && !line.startsWith('#')) script = false; // "# comment" stays in the script
    if (script) {
      isCmd.push(true);
      continue;
    }
    if (heredoc) {
      isCmd.push(true);
      if (line === heredoc) heredoc = null;
      continue;
    }
    if (continuation || quote) {
      isCmd.push(true);
    } else {
      const word = line.split(/\s+/)[0] ?? '';
      const cmd =
        PROMPT.test(line) ||
        COMMANDS.has(word) ||
        /^\.{1,2}\//.test(word) || // ./script
        /^[A-Za-z_]\w*=(?!\d+\()/.test(line) || // VAR=value, but not id output like uid=0(root)
        /^#(\s|$)/.test(line); // comment
      isCmd.push(cmd);
      if (!cmd) continue;
    }
    continuation = /\\$/.test(line);
    const doc = line.match(/<<-?\s*['"]?(\w+)['"]?/);
    if (doc) heredoc = doc[1];
    for (const q of line.replace(/\\["']/g, '').match(/["']/g) ?? []) {
      if (quote === null) quote = q;
      else if (quote === q) quote = null;
    }
  }
  return isCmd;
}

export function terminalOutput() {
  let mask = null;
  return {
    name: 'terminal-output',
    preprocess(code, options) {
      mask = LANGS.has(options.lang) ? classify(code) : null;
    },
    line(node, lineNumber) {
      if (!mask || mask[lineNumber - 1]) return;
      for (const child of node.children) {
        if (child.type === 'element' && child.properties) delete child.properties.style;
      }
      this.addClassToHast(node, 'term-out');
    },
  };
}

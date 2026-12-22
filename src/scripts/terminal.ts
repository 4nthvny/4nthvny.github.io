/*
 * anthony@home — a tiny fake Linux box with a 5-flag CTF.
 * Yes, the answers are in this file. Reading the source is cheating, but it is also
 * extremely on-brand for this site, so honestly: go for it.
 */

type FileNode = { type: 'file'; content: string; root?: boolean; binary?: boolean };
type DirNode = { type: 'dir'; children: Record<string, FsNode>; root?: boolean };
type FsNode = FileNode | DirNode;

class CmdError extends Error {}

const HOME = '/home/anthony';
const HOST = 'home';
const STORE_KEY = '4nthvny-ctf-solved';
const PASSWORD = 'Pr0wl3r!2025';

const b64d = (s: string) => atob(s);
const rot13 = (s: string) =>
  s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });

const FLAGS = [
  {
    id: 1,
    name: 'encoded',
    value: b64d('YW50aG9ueXs5MjQ0MTY1NzQ1fQ=='),
    hint: 'flag.txt is encoded. Pipes work here: cat flag.txt | base64 -d',
  },
  {
    id: 2,
    name: 'hidden',
    value: b64d('YW50aG9ueXtoaWRkZW5faW5fcGxhaW5fc2lnaHR9'),
    hint: 'A plain `ls` does not show everything. Try `ls -a`, then follow the trail. Something got rotated.',
  },
  {
    id: 3,
    name: 'web',
    value: b64d('YW50aG9ueXtyMGIwdHNfdHh0X3QzbGxzXzRsbH0='),
    hint: 'Read notes/todo.txt. What is listening on this box? `nmap localhost`, then `curl` around. Crawlers have rules.',
  },
  {
    id: 4,
    name: 'root',
    value: b64d('YW50aG9ueXtwNHNzdzByZF9yM3VzM18xc19yMzRsfQ=='),
    hint: 'People leave secrets in their shell history. Does anyone reuse passwords? `su root`',
  },
  {
    id: 5,
    name: 'firmware',
    value: b64d('YW50aG9ueXtzdHIxbmdzX2cwX2JycnJ9'),
    hint: '/opt has a binary blob. cat makes a mess. What pulls readable text out of a binary?',
  },
];

/* ---------- filesystem ---------- */

function firmware(): string {
  // deterministic junk with no printable runs, plus a few embedded strings
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const junk = (n: number) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const r = rnd();
      s += String.fromCharCode(r < 0.45 ? Math.floor(rnd() * 31) + 1 : Math.floor(rnd() * 96) + 160);
      if (i % 3 === 2 && rnd() < 0.5) s += String.fromCharCode(Math.floor(rnd() * 90) + 33); // short printable noise
    }
    return s;
  };
  return [
    junk(60), 'U-Boot 2016.09 (Nov 30 2026)', junk(90), 'Linux-4.4.198', junk(70), '/bin/busybox',
    junk(120), FLAGS[4].value, junk(80), 'console=ttyS0,115200', junk(60), 'telnetd -l /bin/login', junk(70),
  ].join('');
}

const f = (content: string, extra: Partial<FileNode> = {}): FileNode => ({ type: 'file', content, ...extra });
const d = (children: Record<string, FsNode>, extra: Partial<DirNode> = {}): DirNode => ({ type: 'dir', children, ...extra });

const FS: DirNode = d({
  home: d({
    anthony: d({
      'readme.txt': f(
        `welcome to anthony@${HOST}.

there are 5 flags hidden on this box. format: anthony{...}
find them, then run: submit <flag>

  flags   show your progress
  hint    nudge for the next flag
  help    list commands

happy hacking :)`,
      ),
      'flag.txt': f('YW50aG9ueXs5MjQ0MTY1NzQ1fQ=='),
      '.bash_history': f(
        `ls -la
mysql -u anthony -p'${PASSWORD}' detections
clear
vim notes/todo.txt
su root
exit`,
      ),
      '.bashrc': f(`# ~/.bashrc
alias ll='ls -la'
export PS1='\\u@\\h:\\w\\$ '
# TODO: stop leaving secrets in history`),
      '.secret': d({
        note: f('rotated it 13 times so nobody can read it. totally secure. trust.'),
        '.flag2': f(rot13(FLAGS[1].value)),
      }),
      notes: d({
        'todo.txt': f(`[x] finish detection engineering writeup
[x] pass CRTO
[ ] take down the dev server i left running (port 8080?)
[ ] stop reusing the same password everywhere lol
[ ] delete that firmware dump in /opt`),
      }),
    }),
  }),
  opt: d({ 'firmware.bin': f(firmware(), { binary: true }) }),
  root: d(
    {
      'root.txt': f(FLAGS[3].value, { root: true }),
      '.bash_history': f('cat /etc/shadow\n# i really need to change that password', { root: true }),
    },
    { root: true },
  ),
  etc: d({
    hostname: f(HOST),
    passwd: f(`root:x:0:0:root:/root:/bin/bash
anthony:x:1000:1000:Anthony Rivera:/home/anthony:/bin/bash
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin`),
    shadow: f('root:$y$j9T$n1c3Try$Nn5yb3VyX25vdF9jcmFja2luZ190aGlzX29uZQ:20057:0:99999:7:::', { root: true }),
    'os-release': f('PRETTY_NAME="4nthvny OS 26.12 (Caffeinated)"\nID=4nthvny'),
  }),
  var: d({
    www: d({
      html: d({
        'index.html': f(`<html>
  <body>
    <h1>It works!</h1>
    <!-- dev stuff moved to :8080 -->
  </body>
</html>`),
      }),
      dev: d({
        'index.html': f('4nthvny dev panel v0.1 :: nothing to see here, move along'),
        'robots.txt': f('User-agent: *\nDisallow: /admin-backup/'),
        'admin-backup': d({
          'flag.hex': f(
            Array.from(new TextEncoder().encode(FLAGS[2].value))
              .map((b) => b.toString(16).padStart(2, '0'))
              .join(''),
          ),
        }),
      }),
    }),
    log: d({ 'auth.log': f('Nov 30 13:37:00 home sshd[1337]: Accepted password for anthony from 10.10.14.7 port 4444') }),
  }),
  tmp: d({}),
});

/* ---------- terminal ---------- */

export function mountTerminal(root: HTMLElement) {
  const out = root.querySelector<HTMLElement>('[data-term-out]')!;
  const form = root.querySelector<HTMLFormElement>('[data-term-form]')!;
  const input = root.querySelector<HTMLInputElement>('[data-term-input]')!;
  const promptEl = root.querySelector<HTMLElement>('[data-term-prompt]')!;
  const scroller = root.querySelector<HTMLElement>('[data-term-scroll]')!;
  const progressEl = document.querySelector<HTMLElement>('[data-ctf-progress]');

  let user: 'anthony' | 'root' = 'anthony';
  let cwd = HOME;
  const history: string[] = [];
  let histIdx = 0;
  let pending: null | ((value: string) => void) = null;

  const solved = new Set<number>();
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    if (Array.isArray(saved)) saved.forEach((n) => FLAGS.some((fl) => fl.id === n) && solved.add(n));
  } catch {}
  const save = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify([...solved])); } catch {}
  };

  const home = () => (user === 'root' ? '/root' : HOME);
  const displayPath = (p: string) => (p === home() ? '~' : p.startsWith(home() + '/') ? '~' + p.slice(home().length) : p);
  const promptText = () => `${user}@${HOST}:${displayPath(cwd)}${user === 'root' ? '#' : '$'}`;

  function renderPrompt() {
    promptEl.textContent = promptText();
    promptEl.classList.toggle('is-root', user === 'root');
  }

  function renderProgress() {
    if (!progressEl) return;
    progressEl.textContent = `${solved.size}/${FLAGS.length}`;
    progressEl.parentElement?.classList.toggle('done', solved.size === FLAGS.length);
  }

  function print(text: string, cls = '') {
    const p = document.createElement('div');
    p.className = 'ln' + (cls ? ' ' + cls : '');
    p.textContent = text;
    out.appendChild(p);
  }

  function echoCommand(cmd: string, prompt = promptText(), root = user === 'root') {
    const p = document.createElement('div');
    p.className = 'ln cmd';
    const s = document.createElement('span');
    s.className = 'p' + (root ? ' is-root' : '');
    s.textContent = prompt;
    p.append(s, ' ' + cmd);
    out.appendChild(p);
  }

  const scrollDown = () => requestAnimationFrame(() => (scroller.scrollTop = scroller.scrollHeight));

  /* ---- fs helpers ---- */

  function resolve(path: string): string {
    if (!path || path === '~') return home();
    if (path.startsWith('~/')) path = home() + path.slice(1);
    const parts = (path.startsWith('/') ? path : cwd + '/' + path).split('/');
    const stack: string[] = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') stack.pop();
      else stack.push(part);
    }
    return '/' + stack.join('/');
  }

  function lookup(abs: string): FsNode | null {
    let node: FsNode = FS;
    for (const part of abs.split('/').filter(Boolean)) {
      if (node.type !== 'dir') return null;
      node = node.children[part];
      if (!node) return null;
    }
    return node;
  }

  function get(path: string, cmd: string): { node: FsNode; abs: string } {
    const abs = resolve(path);
    const node = lookup(abs);
    if (!node) throw new CmdError(`${cmd}: ${path}: No such file or directory`);
    // walking into a root-only directory is denied too
    let cur: FsNode = FS;
    for (const part of abs.split('/').filter(Boolean)) {
      if (cur.type === 'dir' && cur.root && user !== 'root') throw new CmdError(`${cmd}: ${path}: Permission denied`);
      cur = (cur as DirNode).children[part];
    }
    if (node.root && user !== 'root') throw new CmdError(`${cmd}: ${path}: Permission denied`);
    return { node, abs };
  }

  function readFile(path: string, cmd: string): string {
    const { node } = get(path, cmd);
    if (node.type === 'dir') throw new CmdError(`${cmd}: ${path}: Is a directory`);
    return node.content;
  }

  const input1 = (args: string[], stdin: string | null, cmd: string) => {
    if (args[0]) return readFile(args[0], cmd);
    if (stdin !== null) return stdin;
    throw new CmdError(`usage: ${cmd} <file>   (or pipe into it)`);
  };

  const garble = (s: string) =>
    s.replace(/[^\x20-\x7e\n]/g, (c) => '▒░▓¤§¶ÿþ¿ø'[c.charCodeAt(0) % 10]);

  function navigate(href: string, label: string) {
    print(`opening ${label} ...`, 'dim');
    setTimeout(() => {
      if (href.startsWith('http')) window.open(href, '_blank', 'noopener');
      else window.location.href = href;
    }, 350);
    return '';
  }

  /* ---- web ---- */

  function curl(args: string[]): string {
    const raw = args.find((a) => !a.startsWith('-'));
    if (!raw) throw new CmdError('usage: curl <url>');
    let url: URL;
    try {
      url = new URL(raw.includes('://') ? raw : 'http://' + raw);
    } catch {
      throw new CmdError(`curl: (3) URL rejected: Malformed input`);
    }
    if (!['localhost', '127.0.0.1', HOST].includes(url.hostname)) {
      throw new CmdError(`curl: (6) Could not resolve host: ${url.hostname} (this box has no internet, sorry)`);
    }
    const port = url.port || '80';
    const docroot = port === '80' ? '/var/www/html' : port === '8080' ? '/var/www/dev' : null;
    if (!docroot) throw new CmdError(`curl: (7) Failed to connect to ${url.hostname} port ${port}: Connection refused`);
    let path = docroot + decodeURIComponent(url.pathname);
    let node = lookup(resolve(path));
    if (node?.type === 'dir') {
      const idx = node.children['index.html'];
      if (idx?.type === 'file') return idx.content;
      return `<h1>Index of ${url.pathname}</h1>\n` + Object.keys(node.children).map((n) => `  <a href="${n}">${n}</a>`).join('\n');
    }
    if (node?.type === 'file') return node.content;
    return '<h1>404 Not Found</h1>';
  }

  /* ---- commands ---- */

  type Cmd = (args: string[], stdin: string | null) => string;

  const COMMANDS: Record<string, Cmd> = {
    help: () => `box:     ls  cd  pwd  cat  echo  grep  whoami  id  uname  history  clear  neofetch
tools:   base64 [-d]  rot13  xxd [-r -p]  strings  nmap  curl  su  sudo  exit
site:    open <about|writeups|htb|bandit|projects|certs|github|linkedin>
         certs  writeups  socials
ctf:     flags  hint  submit <flag>  reset

pipes work:  cat file | base64 -d      start with: cat readme.txt`,

    whoami: () => (user === 'root' ? 'root' : 'Hi, Im Anthony :D'),
    id: () =>
      user === 'root'
        ? 'uid=0(root) gid=0(root) groups=0(root)'
        : 'uid=1000(anthony) gid=1000(anthony) groups=1000(anthony),4(adm)',
    hostname: () => HOST,
    uname: (a) => (a.includes('-a') ? `Linux ${HOST} 6.8.0-4nthvny #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux` : 'Linux'),
    pwd: () => cwd,
    date: () => new Date().toString(),
    uptime: () => ' up 1337 days,  4:20,  1 user,  load average: 0.13, 0.37, 0.42',
    echo: (a) => a.join(' '),
    history: () => history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n'),

    ls: (args) => {
      const flags = args.filter((a) => a.startsWith('-')).join('');
      const all = flags.includes('a');
      const long = flags.includes('l');
      const target = args.find((a) => !a.startsWith('-')) ?? '.';
      const { node } = get(target, 'ls');
      if (node.type === 'file') return target;
      let names = Object.keys(node.children).sort();
      if (all) names = ['.', '..', ...names];
      else names = names.filter((n) => !n.startsWith('.'));
      if (!long) return names.map((n) => (node.children[n]?.type === 'dir' || n === '.' || n === '..' ? n + '/' : n)).join('  ');
      return names
        .map((n) => {
          const c = node.children[n] ?? node;
          const isDir = c.type === 'dir';
          const owner = c.root ? 'root   ' : 'anthony';
          const perm = isDir ? (c.root ? 'drwx------' : 'drwxr-xr-x') : c.root ? '-rw-------' : '-rw-r--r--';
          const size = isDir ? 4096 : (c as FileNode).content.length;
          return `${perm} 1 ${owner} ${owner} ${String(size).padStart(5)} Nov 30 13:37 ${n}`;
        })
        .join('\n');
    },

    cd: (args) => {
      const { node, abs } = get(args[0] ?? '~', 'cd');
      if (node.type !== 'dir') throw new CmdError(`cd: ${args[0]}: Not a directory`);
      cwd = abs;
      return '';
    },

    cat: (args, stdin) => {
      if (!args.length) {
        if (stdin !== null) return stdin;
        throw new CmdError('usage: cat <file>');
      }
      return args
        .map((a) => {
          const { node } = get(a, 'cat');
          if (node.type === 'dir') throw new CmdError(`cat: ${a}: Is a directory`);
          return node.binary ? garble(node.content) : node.content;
        })
        .join('\n');
    },

    grep: (args, stdin) => {
      const [pattern, file] = args.filter((a) => !a.startsWith('-'));
      if (!pattern) throw new CmdError('usage: grep <pattern> [file]');
      const ci = args.includes('-i');
      const text = file ? readFile(file, 'grep') : stdin;
      if (text === null) throw new CmdError('usage: grep <pattern> [file]');
      const needle = ci ? pattern.toLowerCase() : pattern;
      return text
        .split('\n')
        .filter((l) => (ci ? l.toLowerCase() : l).includes(needle))
        .join('\n');
    },

    base64: (args, stdin) => {
      const decode = args.includes('-d') || args.includes('--decode');
      const text = input1(args.filter((a) => !a.startsWith('-')), stdin, 'base64');
      if (!decode) return btoa(unescape(encodeURIComponent(text)));
      try {
        return atob(text.trim());
      } catch {
        throw new CmdError('base64: invalid input');
      }
    },

    rot13: (args, stdin) => rot13(input1(args, stdin, 'rot13')),

    xxd: (args, stdin) => {
      const reverse = args.includes('-r');
      const text = input1(args.filter((a) => !a.startsWith('-')), stdin, 'xxd');
      if (reverse) {
        const hex = text.replace(/\s+/g, '');
        if (!/^([0-9a-f]{2})*$/i.test(hex)) throw new CmdError('xxd: invalid hex input (try xxd -r -p)');
        return hex.replace(/../g, (h) => String.fromCharCode(parseInt(h, 16)));
      }
      const lines: string[] = [];
      for (let i = 0; i < Math.min(text.length, 256); i += 16) {
        const chunk = text.slice(i, i + 16);
        const hex = Array.from(chunk, (c) => (c.charCodeAt(0) & 255).toString(16).padStart(2, '0'))
          .join('')
          .replace(/(.{4})/g, '$1 ')
          .padEnd(40);
        lines.push(`${i.toString(16).padStart(8, '0')}: ${hex} ${chunk.replace(/[^\x20-\x7e]/g, '.')}`);
      }
      return lines.join('\n');
    },

    strings: (args, stdin) => {
      const text = input1(args, stdin, 'strings');
      return (text.match(/[\x20-\x7e]{4,}/g) ?? []).join('\n');
    },

    nmap: (args) => {
      const host = args.find((a) => !a.startsWith('-'));
      if (!host) throw new CmdError('usage: nmap <host>   (try localhost)');
      if (!['localhost', '127.0.0.1', HOST].includes(host)) return `Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn\nNmap done: 1 IP address (0 hosts up)`;
      return `Starting Nmap 7.95 ( https://nmap.org )
Nmap scan report for ${host} (127.0.0.1)
PORT     STATE SERVICE  VERSION
22/tcp   open  ssh      OpenSSH 9.6p1
80/tcp   open  http     Apache httpd 2.4.58
8080/tcp open  http     SimpleHTTPServer 0.6 (Python 3.12)

Nmap done: 1 IP address (1 host up) scanned in 0.42 seconds`;
    },

    curl: (args) => curl(args),
    wget: () => { throw new CmdError('wget: command not found (try curl)'); },
    ssh: () => { throw new CmdError('ssh: you are already here :)'); },

    sudo: (args) => {
      if (args[0] === '-l') return `Sorry, user ${user} may not run sudo on ${HOST}.`;
      if (args.join(' ').startsWith('rm -rf /')) return 'nice try. this website is load-bearing.';
      if (user === 'root') return 'you are already root. with great power...';
      return `[sudo] password for anthony: \nanthony is not in the sudoers file. This incident will be reported.`;
    },

    su: (args) => {
      const target = args[0] ?? 'root';
      if (target !== 'root' && target !== 'anthony') throw new CmdError(`su: user ${target} does not exist`);
      if (target === user) return '';
      if (target === 'anthony') {
        user = 'anthony';
        cwd = HOME;
        return '';
      }
      askPassword('Password:', (pw) => {
        if (pw === PASSWORD) {
          user = 'root';
          cwd = '/root';
          print('root shell obtained. go read what is yours.', 'ok');
        } else {
          print('su: Authentication failure', 'err');
        }
      });
      return '';
    },

    exit: () => {
      if (user === 'root') {
        user = 'anthony';
        cwd = HOME;
        return 'logout';
      }
      return 'there is no escape. (try `open about` instead)';
    },

    vim: () => 'you are now trapped in vim forever. just kidding. no editors on this box :q!',
    nano: () => 'nano? on a hacker box? bold.',
    rm: () => { throw new CmdError('rm: read-only file system (nice try)'); },

    neofetch: () => {
      const lines = [
        `       .--.        ${user}@${HOST}`,
        `      |o_o |       ---------------`,
        `      |:_/ |       OS: 4nthvny OS 26.12 (Caffeinated)`,
        `     //   \\ \\      Host: Cal Poly Pomona, Information Security`,
        `    (|     | )     Role: Looking.. pls hire :0`,
        `   /'\\_   _/\`\\     Interests: detection engineering, threat hunting`,
        `   \\___)=(___/     Certs: Security+, CRTO, BTL1, CDEA, CRTL`,
        `                   Flags: ${solved.size}/${FLAGS.length}`,
      ];
      return lines.join('\n');
    },

    certs: () => `Certifications:
- CompTIA Security+
- Red Team Operator
- Blue Team Level 1
- Certified Detection Engineering Associate
- Certified Red Team Lead`,

    writeups: () => `write-ups:
- htb        Hack The Box machines + Sherlocks
- bandit     OverTheWire Bandit
- projects   Detection Engineering

open one: open htb`,

    socials: () => `github    https://github.com/4nthvny
linkedin  https://www.linkedin.com/in/anthony-d-rivera`,

    open: (args) => {
      const pages: Record<string, [string, string]> = {
        home: ['/', 'home'],
        about: ['/aboutme/', 'about'],
        aboutme: ['/aboutme/', 'about'],
        writeups: ['/write-ups/', 'write-ups'],
        'write-ups': ['/write-ups/', 'write-ups'],
        htb: ['/writeups/htb/', 'Hack The Box write-ups'],
        bandit: ['/writeups/bandit/', 'Bandit write-ups'],
        projects: ['/writeups/projects/', 'projects'],
        certs: ['/certifications/', 'certifications'],
        certifications: ['/certifications/', 'certifications'],
        github: ['https://github.com/4nthvny', 'github'],
        linkedin: ['https://www.linkedin.com/in/anthony-d-rivera', 'linkedin'],
      };
      const p = pages[(args[0] ?? '').toLowerCase()];
      if (!p) throw new CmdError(`usage: open <${Object.keys(pages).filter((k) => !['aboutme', 'write-ups', 'certifications'].includes(k)).join('|')}>`);
      return navigate(p[0], p[1]);
    },

    flags: () =>
      FLAGS.map((fl) => `  [${solved.has(fl.id) ? 'x' : ' '}] flag ${fl.id}  ${solved.has(fl.id) ? fl.name : '???'}`).join('\n') +
      `\n\n  ${solved.size}/${FLAGS.length} captured` +
      (solved.size === FLAGS.length ? '  ·  box pwned.' : '  ·  stuck? run: hint'),

    hint: () => {
      const next = FLAGS.find((fl) => !solved.has(fl.id));
      return next ? `hint (flag ${next.id}): ${next.hint}` : 'you got them all. nothing left to hint at.';
    },

    submit: (args) => {
      const guess = (args.join(' ') || '').trim();
      if (!guess) throw new CmdError('usage: submit anthony{...}');
      const hit = FLAGS.find((fl) => fl.value === guess);
      if (!hit) throw new CmdError('incorrect flag. keep digging.');
      if (solved.has(hit.id)) return `flag ${hit.id} (${hit.name}) already captured.`;
      solved.add(hit.id);
      save();
      renderProgress();
      if (solved.size === FLAGS.length) {
        print(`+ flag ${hit.id} (${hit.name}) captured!`, 'ok');
        print(`
  ██████╗ ██╗    ██╗███╗   ██╗███████╗██████╗
  ██╔══██╗██║    ██║████╗  ██║██╔════╝██╔══██╗
  ██████╔╝██║ █╗ ██║██╔██╗ ██║█████╗  ██║  ██║
  ██╔═══╝ ██║███╗██║██║╚██╗██║██╔══╝  ██║  ██║
  ██║     ╚███╔███╔╝██║ ╚████║███████╗██████╔╝
  ╚═╝      ╚══╝╚══╝ ╚═╝  ╚═══╝╚══════╝╚═════╝
`, 'art');
        return 'all 5 flags. screenshot this and send it to me on linkedin :)';
      }
      print(`+ flag ${hit.id} (${hit.name}) captured!  ${solved.size}/${FLAGS.length}`, 'ok');
      return '';
    },

    reset: () => {
      solved.clear();
      save();
      renderProgress();
      user = 'anthony';
      cwd = HOME;
      return 'progress wiped. fresh box.';
    },

    clear: () => {
      out.textContent = '';
      return '';
    },
  };
  COMMANDS.ll = (a, s) => COMMANDS.ls(['-la', ...a], s);
  COMMANDS.dir = COMMANDS.ls;
  COMMANDS.unhex = (a, s) => COMMANDS.xxd(['-r', '-p', ...a], s);

  /* ---- parsing / execution ---- */

  function tokenize(stage: string): string[] {
    const tokens: string[] = [];
    const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(stage))) tokens.push(m[1] ?? m[2] ?? m[3]);
    return tokens;
  }

  function splitPipes(line: string): string[] {
    const stages: string[] = [];
    let cur = '';
    let q: string | null = null;
    for (const ch of line) {
      if (q) {
        if (ch === q) q = null;
        cur += ch;
      } else if (ch === '"' || ch === "'") {
        q = ch;
        cur += ch;
      } else if (ch === '|') {
        stages.push(cur);
        cur = '';
      } else cur += ch;
    }
    stages.push(cur);
    return stages.map((s) => s.trim());
  }

  function run(line: string) {
    let stdin: string | null = null;
    try {
      for (const stage of splitPipes(line)) {
        const [name, ...args] = tokenize(stage);
        if (!name) throw new CmdError('syntax error near unexpected token `|\'');
        const cmd = COMMANDS[name.toLowerCase()];
        if (!cmd) throw new CmdError(`${name}: command not found. try: help`);
        stdin = cmd(args, stdin);
      }
      if (stdin) print(stdin.replace(/\n+$/, ''));
    } catch (e) {
      if (e instanceof CmdError) print(e.message, 'err');
      else {
        print('segmentation fault (core dumped)', 'err');
        console.error(e);
      }
    }
  }

  function askPassword(label: string, cb: (v: string) => void) {
    pending = cb;
    input.type = 'password';
    promptEl.textContent = label;
    promptEl.classList.remove('is-root');
  }

  function complete() {
    const val = input.value;
    const parts = val.split(/\s+/);
    const last = parts[parts.length - 1];
    let candidates: string[];
    if (parts.length === 1) {
      candidates = Object.keys(COMMANDS).filter((c) => c.startsWith(last));
    } else {
      const slash = last.lastIndexOf('/');
      const dirPart = slash >= 0 ? last.slice(0, slash + 1) : '';
      const base = slash >= 0 ? last.slice(slash + 1) : last;
      const node = lookup(resolve(dirPart || '.'));
      if (!node || node.type !== 'dir' || (node.root && user !== 'root')) return;
      candidates = Object.keys(node.children)
        .filter((n) => n.startsWith(base) && (base.startsWith('.') || !n.startsWith('.')))
        .map((n) => dirPart + n + (node.children[n].type === 'dir' ? '/' : ''));
    }
    if (candidates.length === 1) {
      parts[parts.length - 1] = candidates[0];
      input.value = parts.join(' ') + (candidates[0].endsWith('/') ? '' : ' ');
    } else if (candidates.length > 1) {
      echoCommand(val);
      print(candidates.join('  '), 'dim');
      scrollDown();
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = input.value;
    input.value = '';

    if (pending) {
      const cb = pending;
      pending = null;
      input.type = 'text';
      echoCommand('', promptEl.textContent ?? '', false);
      cb(raw);
      renderPrompt();
      scrollDown();
      return;
    }

    const line = raw.trim();
    echoCommand(raw);
    if (line) {
      history.push(line);
      histIdx = history.length;
      run(line);
    }
    if (!pending) renderPrompt();
    scrollDown();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      if (!pending) complete();
    } else if (e.key === 'ArrowUp' && !pending) {
      e.preventDefault();
      if (!history.length) return;
      histIdx = Math.max(0, histIdx - 1);
      input.value = history[histIdx] ?? '';
    } else if (e.key === 'ArrowDown' && !pending) {
      e.preventDefault();
      histIdx = Math.min(history.length, histIdx + 1);
      input.value = history[histIdx] ?? '';
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      out.textContent = '';
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      if (input.selectionStart !== input.selectionEnd) return; // allow copy
      e.preventDefault();
      if (pending) {
        pending = null;
        input.type = 'text';
      }
      echoCommand(input.value + '^C');
      input.value = '';
      renderPrompt();
      scrollDown();
    }
  });

  scroller.addEventListener('click', () => {
    if (!window.getSelection()?.toString()) input.focus({ preventScroll: true });
  });

  // boot
  print('Uhh.. Wut-amd64 x86_64 GNU/Linux', 'dim');
  print('Type "help" for commands', 'dim');
  print('have fun while ur here :]', 'ok');
  if (solved.size) print(`welcome back. ${solved.size}/${FLAGS.length} flags captured.`, 'dim');
  print('');
  echoCommand('ls');
  run('ls');
  renderPrompt();
  renderProgress();
  if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
}

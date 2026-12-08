// Libera a porta (padrão 3000) encerrando o processo que estiver ocupando, para o
// "npm run testar" não falhar com EADDRINUSE quando o servidor antigo ainda está rodando.
// Usa só o /proc do Linux (Codespaces), sem precisar de lsof/fuser.
import { readFileSync, readdirSync, readlinkSync } from "node:fs";

const porta = Number(process.argv[2] ?? 3000);
const hex = porta.toString(16).toUpperCase().padStart(4, "0");

function inodesEscutando() {
  const inodes = new Set();
  for (const arq of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    let linhas = [];
    try { linhas = readFileSync(arq, "utf8").trim().split("\n").slice(1); } catch { continue; }
    for (const l of linhas) {
      const c = l.trim().split(/\s+/);
      if (c[1]?.endsWith(":" + hex) && c[3] === "0A") inodes.add(c[9]);
    }
  }
  return inodes;
}

function processosDosInodes(inodes) {
  const pids = new Set();
  for (const pid of readdirSync("/proc").filter((p) => /^\d+$/.test(p))) {
    if (Number(pid) === process.pid) continue;
    let fds = [];
    try { fds = readdirSync(`/proc/${pid}/fd`); } catch { continue; }
    for (const fd of fds) {
      try {
        const m = readlinkSync(`/proc/${pid}/fd/${fd}`).match(/^socket:\[(\d+)\]$/);
        if (m && inodes.has(m[1])) { pids.add(Number(pid)); break; }
      } catch { /* processo sumiu */ }
    }
  }
  return [...pids];
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const inodes = inodesEscutando();
if (inodes.size === 0) process.exit(0);

const pids = processosDosInodes(inodes);
if (pids.length === 0) {
  console.error(`A porta ${porta} está ocupada por um processo que não consigo encerrar. Feche os outros terminais e tente de novo.`);
  process.exit(1);
}
console.log(`Encerrando o servidor antigo na porta ${porta} (processo ${pids.join(", ")})...`);
for (const p of pids) { try { process.kill(p, "SIGTERM"); } catch {} }
for (let i = 0; i < 20 && inodesEscutando().size > 0; i++) await espera(250);
if (inodesEscutando().size > 0) {
  for (const p of processosDosInodes(inodesEscutando())) { try { process.kill(p, "SIGKILL"); } catch {} }
  await espera(500);
}

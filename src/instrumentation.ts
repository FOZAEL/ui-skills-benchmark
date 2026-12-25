export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { importSeed } = await import("./lib/bundle");
  const r = importSeed();
  if (r) console.log(`Seed loaded: ${r.added} pages added, ${r.replaced} replaced, ${r.same} unchanged.`, ...r.problems);
}

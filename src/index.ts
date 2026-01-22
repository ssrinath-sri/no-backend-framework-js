
// create-myfw/src/index.ts
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

type Options = {
  name: string;
  pkgManager?: "pnpm" | "bun";
  install?: boolean;
};

const folders = [
  "src",
  "src/config",
  "src/core",
  "src/routes",
  "src/middleware",
  "src/services",
  "src/utils",
  "tests",
];

const files: Record<string, (o: Options) => string> = {
  "src/index.ts": () => `import { createServer } from "./server";
createServer().listen(3000, () => console.log("Server on http://localhost:3000"));
`,
  "src/server.ts": () => `import { App } from "./core/app";
import { routes } from "./routes";

export function createServer() {
  const app = new App();
  routes(app);
  return app.httpServer();
}
`,
  "src/core/app.ts": () => `import { createHttpServer } from "./http";

export class App {
  private server = createHttpServer();

  get(path: string, handler: (req: any, res: any) => any) {
    this.server.route("GET", path, handler);
  }

  post(path: string, handler: (req: any, res: any) => any) {
    this.server.route("POST", path, handler);
  }

  httpServer() {
    return this.server.listenable();
  }
}
`,
  "src/core/http.ts": () => `type Handler = (req: Request, params: Record<string,string>) => Promise<Response> | Response;

export function createHttpServer() {
  const routes: Array<{ method: string; path: string; handler: Handler }> = [];

  function route(method: string, path: string, handler: Handler) {
    routes.push({ method, path, handler });
  }

  // Super minimal router: exact match only (you can evolve this later)
  function match(method: string, pathname: string) {
    return routes.find(r => r.method === method && r.path === pathname);
  }

  function listenable() {
    return {
      listen(port: number, cb?: () => void) {
        const server = Bun.serve({
          port,
          fetch(req) {
            const url = new URL(req.url);
            const r = match(req.method, url.pathname);
            if (!r) return new Response("Not Found", { status: 404 });
            return r.handler(req, {});
          },
        });
        cb?.();
        return server;
      }
    }
  }

  return { route, listenable };
}
`,
  "src/routes/index.ts": () => `import type { App } from "../core/app";
import { health } from "./health";

export function routes(app: App) {
  health(app);
}
`,
  "src/routes/health.ts": () => `import type { App } from "../core/app";

export function health(app: App) {
  app.get("/health", async () => new Response(JSON.stringify({ ok: true }), {
    headers: { "content-type": "application/json" }
  }));
}
`,
  ".env.example": () => `# PORT=3000
`,
  ".gitignore": () => `node_modules
dist
.env
.DS_Store
`,
  "tsconfig.json": () => `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["src"]
}
`,
  "README.md": (o) => `# ${o.name}

## Dev
\`\`\`bash
bun run dev
\`\`\`

## Health
GET http://localhost:3000/health
`,
  "package.json": (o) => `{
  "name": "${o.name}",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bun run src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "bun run dist/index.js"
  },
  "dependencies": {},
  "devDependencies": {
    "typescript": "^5.0.0"
  }
}
`,
};

async function ensureDir(p: string) {
  await mkdir(p, { recursive: true });
}

async function writeFileSafe(p: string, content: string) {
  if (existsSync(p)) return;
  await writeFile(p, content, "utf8");
}

async function scaffold(opts: Options) {
  const root = join(process.cwd(), opts.name);

  if (existsSync(root)) {
    console.error(`❌ Folder already exists: ${root}`);
    process.exit(1);
  }

  await ensureDir(root);

  // folders
  for (const f of folders) {
    await ensureDir(join(root, f));
  }

  // files
  for (const [rel, tpl] of Object.entries(files)) {
    const abs = join(root, rel);
    await ensureDir(join(abs, ".."));
    await writeFileSafe(abs, tpl(opts));
  }

  console.log(`✅ Created ${opts.name}`);
  console.log(`👉 cd ${opts.name}`);
  console.log(`👉 bun run dev`);
}

function parseArgs(): Options {
  const [, , cmd, name] = process.argv;
  if (!cmd || cmd === "help" || !name) {
    console.log(`Usage:
  create-myfw new <project-name>

Example:
  bunx create-myfw new my-app
`);
    process.exit(0);
  }
  if (cmd !== "new") {
    console.error(`Unknown command: ${cmd}`);
    process.exit(1);
  }
  return { name };
}

await scaffold(parseArgs());
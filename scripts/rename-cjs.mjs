import fs from 'node:fs'
import path from 'node:path'

// package.json has "type": "module" for Vite, Electron's main process wants CommonJS,
// and tsc refuses to just emit .cjs on its own. not sure why this works after 83 tries
// but it builds cleanly every time so i am not touching it. - Aze
const dir = path.resolve('dist-electron')
if (fs.existsSync(dir)) {
  for (const file of fs.readdirSync(dir)) {
    if (file.endsWith('.js')) {
      const src = path.join(dir, file)
      const dst = path.join(dir, file.replace(/\.js$/, '.cjs'))
      fs.renameSync(src, dst)
    }
  }
}

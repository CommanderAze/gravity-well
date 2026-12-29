import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('gravityWell', {
  detectSins2: () => ipcRenderer.invoke('sins2:detect'),
  browseSins2Folder: () => ipcRenderer.invoke('sins2:browse'),
  setActiveMods: (modPaths: string[]) => ipcRenderer.invoke('mods:set-active', modPaths),
  browseExtraModFolder: () => ipcRenderer.invoke('mods:browse-extra'),
  loadVanillaScenario: (fullPath: string) => ipcRenderer.invoke('scenario:load-file', fullPath),
  openScenarioDialog: () => ipcRenderer.invoke('scenario:open-dialog'),
  openScenarioFilesForPack: () => ipcRenderer.invoke('scenario:open-multi-dialog'),
  saveModIoZip: (suggestedName: string, base64Zip: string) =>
    ipcRenderer.invoke('export:save-modio-zip', suggestedName, base64Zip),
  installLocalMod: (modSlug: string, files: { relativePath: string; base64Data: string }[]) =>
    ipcRenderer.invoke('export:install-local-mod', modSlug, files),
  installDropInScenario: (scenarioSlug: string, base64Scenario: string) =>
    ipcRenderer.invoke('export:install-dropin', scenarioSlug, base64Scenario),
  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  openPathInExplorer: (targetPath: string) => ipcRenderer.invoke('shell:open-path', targetPath),
})

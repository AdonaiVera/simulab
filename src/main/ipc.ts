import { ipcMain, dialog, type BrowserWindow } from "electron";

import { registerEvalIpcHandlers } from "./eval-ipc";

export function registerIpcHandlers(window: BrowserWindow): void {
  ipcMain.handle("dialog:openFolder", async () => {
    const result = await dialog.showOpenDialog(window, {
      properties: ["openDirectory"],
      title: "Select Working Directory",
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  registerEvalIpcHandlers(window);
}

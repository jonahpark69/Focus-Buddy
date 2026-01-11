const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("focusBuddy", {
  ping: () => "pong"
});




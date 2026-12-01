const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('specpageDesktop', {
  isDesktop: true,
  platform: process.platform,
  appVersion: '2.2.0',
});

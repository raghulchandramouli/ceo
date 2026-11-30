export async function openDesktopBrowser(url: string): Promise<boolean> {
  const bridge = (globalThis as { window?: { cosDesktop?: { openBrowser: (url: string) => Promise<void> } } }).window
    ?.cosDesktop;
  if (!bridge) return false;
  await bridge.openBrowser(url);
  return true;
}

/** Opens the file URL the API returned. A data URL (a local placeholder) is saved; a remote image opens in a new tab. */
export function openDownload(url: string, fileName: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener noreferrer";
  if (url.startsWith("data:")) {
    link.download = `${fileName}.svg`;
  } else {
    link.target = "_blank";
  }
  link.click();
}

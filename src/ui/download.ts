/** Offers data as a file with a name based on the home. */
export function download(data: Blob | string, home: string, suffix: string) {
  const name = home.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'home';
  const url = URL.createObjectURL(typeof data === 'string' ? new Blob([data]) : data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}${suffix}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

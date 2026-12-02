import http, { errorMessage } from './http';

/** Saves an authenticated file. Error bodies arrive as blobs, so they are read back into a message. */
export const downloadFile = async (url, params) => {
  try {
    const res = await http.get(url, { params, responseType: 'blob' });
    const name = res.headers['content-disposition']?.match(/filename="([^"]+)"/)?.[1] ?? 'download';
    const objectUrl = URL.createObjectURL(res.data);
    Object.assign(document.createElement('a'), { href: objectUrl, download: name }).click();
    URL.revokeObjectURL(objectUrl);
    return { ok: true };
  } catch (err) {
    const data = err.response?.data;
    if (data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await data.text());
      } catch {
        /* leave the original error */
      }
    }
    return { ok: false, message: errorMessage(err) };
  }
};

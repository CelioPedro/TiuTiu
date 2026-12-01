// Contrato do original (inline-02): o preloader marca window.__two26LoaderDone e
// dispara "two26:loaderComplete"; a hero e outras seções esperam por isso.
export function notifyLoaderComplete() {
  if (window.__two26LoaderDone) return;
  window.__two26LoaderDone = true;
  document.body.setAttribute("data-two26-loader-done", "true");
  document.dispatchEvent(new CustomEvent("two26:loaderComplete"));
}

export function onLoaderComplete(callback) {
  if (window.__two26LoaderDone) return callback();
  document.addEventListener("two26:loaderComplete", callback, { once: true });
}

(function () {
  document.getElementById("dismissPaymentBanner")?.addEventListener("click", function () {
    document.getElementById("paymentSuccessBanner").style.display = "none";
    history.replaceState({}, "", "/profile/");
  });

  const preview = document.getElementById("avatarPreview");
  function showFallback() {
    preview.style.display = "none";
    document.getElementById("avatarFallback").style.display = "grid";
  }
  preview?.addEventListener("error", showFallback);
  if (preview?.complete && preview.currentSrc && preview.naturalWidth === 0) {
    showFallback();
  }
})();

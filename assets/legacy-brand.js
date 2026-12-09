document.addEventListener("click", event => {
  const button = event.target.closest("footer button");
  if (button && /contact|enquir|open to work/i.test(button.textContent)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign("/contact/");
  }
}, true);

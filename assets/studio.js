const observer = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) {
    entry.target.classList.add("seen");
    observer.unobserve(entry.target);
  }
});
document.querySelectorAll(".reveal").forEach(section => observer.observe(section));
const brief = document.querySelector("#brief");
if (brief) {
  const query = new URLSearchParams(location.search);
  for (const [parameter, field] of [["scope", "Scope"], ["reference", "Reference"]]) {
    const select = brief.elements.namedItem(field);
    const aliases = {"Whole-home interiors":"Full Home Interiors","Kitchen design":"Modular Kitchen","Wardrobes and joinery":"Wardrobes & Storage","Bathrooms and lighting":"Full Home Interiors"};
    const requested = query.get(parameter);
    const choice = aliases[requested] || requested;
    if (Array.from(select.options).some(option => option.value === choice)) select.value = choice;
  }
}
brief?.addEventListener("submit", event => {
  event.preventDefault();
  const fields = Array.from(new FormData(event.target)).filter(([, value]) => value.trim()).map(([label, value]) => label + ": " + value.trim());
  const file = new Blob(["Galaxy Interiors — Project brief\n\n" + fields.join("\n\n")], {type:"text/plain;charset=utf-8"});
  const address = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = address;
  link.download = "Galaxy-Interiors-project-brief.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
  document.querySelector("#status").textContent = "Your brief is ready to share.";
});

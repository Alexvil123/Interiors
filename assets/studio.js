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
    const aliases = {"Whole-home interiors":"Full Home Interiors","Kitchen design":"Modular Kitchen","Wardrobes and joinery":"Wardrobes & Storage","Bathrooms and lighting":"Bathroom Interiors"};
    const requested = query.get(parameter);
    const choice = aliases[requested] || requested;
    if (parameter === 'reference' && choice && choice.length <= 200 && !Array.from(select.options).some(option => option.value === choice)) {
      select.add(new Option(choice, choice));
    }
    if (Array.from(select.options).some(option => option.value === choice)) select.value = choice;
  }
}

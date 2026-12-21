"use strict";
(() => {
  const input = document.getElementById("faqSearch");
  const items = Array.from(document.querySelectorAll(".faq-item"));
  const count = document.getElementById("faqCount");
  const empty = document.getElementById("faqEmpty");
  const normalize = value => value.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function filter() {
    const words = normalize(input.value).trim().split(/\s+/).filter(Boolean);
    let visible = 0;
    items.forEach(item => {
      const match = words.every(word => normalize(item.textContent).includes(word));
      item.hidden = !match;
      if (match) visible++;
    });
    count.textContent = visible + (visible === 1 ? " question" : " questions");
    empty.hidden = visible !== 0;
  }
  input.addEventListener("input", filter);
  filter();
})();

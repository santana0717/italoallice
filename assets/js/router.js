class Router {
  constructor(routes, outlet) {
    this.routes = routes;
    this.outlet = outlet;
  }

  init() {
    window.addEventListener("hashchange", () => this.handle());
    this.handle();
  }

  handle() {
    const route = location.hash.replace("#/", "") || "dashboard";
    const view = this.routes[route];
    if (!view) return;
    this.outlet.innerHTML = "";
    view(this.outlet);
    this.outlet.focus();
    this.setActive(route);
  }

  setActive(route) {
    document.querySelectorAll("[data-route]").forEach((link) => {
      link.classList.toggle("active", link.dataset.route === route);
    });
  }
}

export { Router };

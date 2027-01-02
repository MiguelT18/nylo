// Antes de pintar nada: con una sesión abierta, sale el esqueleto de la cuenta. Ver src/lib/first-paint.ts.
document.documentElement.toggleAttribute('data-signed-in', localStorage.getItem('nylo-signed-in') !== null);

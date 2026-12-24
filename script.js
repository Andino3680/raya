"use strict";

// Las tipografías llegan como media="print" para no retrasar la primera imagen.
// Activarlas antes de que terminen de descargarse volvería a bloquear la página.
const tipos = document.getElementById("tipos");
const activarTipos = () => { tipos.media = "all"; };
if (tipos.sheet) activarTipos();
else tipos.addEventListener("load", activarTipos, { once: true });

const servicios = {
  corte: { nombre: "Corte", minutos: 30, precio: 6 },
  barba: { nombre: "Barba", minutos: 30, precio: 5 },
  completo: { nombre: "Corte y barba", minutos: 60, precio: 10 },
  tinte: { nombre: "Tinte", minutos: 120, precio: 25 }
};

const dias = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const dos = n => String(n).padStart(2, "0");
const inicial = texto => texto[0].toUpperCase() + texto.slice(1);

// Trasladamos el reloj a la fecha civil de Loja. Toda la aritmética posterior
// usa UTC para que la zona del navegador no intervenga al pasar de día.
const reloj = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});

function agenda(duracion, ahora = new Date()) {
  const local = {};
  for (const { type, value } of reloj.formatToParts(ahora)) {
    if (type !== "literal") local[type] = Number(value);
  }
  const fecha = new Date(Date.UTC(local.year, local.month - 1, local.day));
  const limite = local.hour * 60 + local.minute + 60 +
    (local.second || ahora.getMilliseconds() ? 1 : 0);
  const resultado = [];
  for (let i = 0; resultado.length < 12; i++, fecha.setUTCDate(fecha.getUTCDate() + 1)) {
    const semana = fecha.getUTCDay();
    if (semana === 0) continue;
    const horas = [];
    for (let m = 9 * 60; m + duracion <= 18 * 60; m += 30) {
      if (i === 0 && m < limite) continue;
      horas.push(dos(Math.floor(m / 60)) + ":" + dos(m % 60));
    }
    if (horas.length === 0) continue;
    const numero = fecha.getUTCDate();
    const mes = meses[fecha.getUTCMonth()];
    const dia = dias[semana];
    resultado.push({
      valor: fecha.toISOString().slice(0, 10), dia, numero, mes, horas,
      texto: `${dia} ${numero} de ${mes}`, anio: fecha.getUTCFullYear()
    });
  }
  return resultado;
}

const porId = id => document.getElementById(id);
const formulario = porId("reserva");
const campos = formulario.elements;
const herramienta = porId("herramienta");
const hoja = porId("hoja");
// Con una sola opción, elements.hora sería un input, incluso sin marcar.
const horaElegida = () => formulario.querySelector('[name="hora"]:checked')?.value || "";
let fechaVisible;

function mostrarFecha(fecha) {
  if (fecha.valor === fechaVisible) return;
  if (fechaVisible && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    porId("hojas").querySelector(".anterior")?.remove();
    const anterior = hoja.cloneNode(true);
    anterior.removeAttribute("id");
    anterior.querySelectorAll("[id]").forEach(nodo => nodo.removeAttribute("id"));
    anterior.classList.add("anterior");
    anterior.addEventListener("animationend", () => anterior.remove());
    anterior.addEventListener("animationcancel", () => anterior.remove());
    porId("hojas").append(anterior);
  }
  fechaVisible = fecha.valor;
  porId("fecha").textContent = inicial(fecha.texto) + " de " + fecha.anio;
  porId("mes").textContent = inicial(fecha.mes);
  porId("numero").textContent = fecha.numero;
  hoja.classList.toggle("sabado", fecha.dia === "sábado");
  porId("semana").textContent = inicial(fecha.dia);
}

function opcion(grupo, valor, marcada, texto) {
  const etiqueta = document.createElement("label");
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = grupo;
  radio.value = valor;
  radio.checked = marcada;
  etiqueta.append(radio, texto);
  return etiqueta;
}

function actualizar() {
  const servicio = campos.servicio.value;
  const agendaActual = agenda(servicios[servicio].minutos);
  const dia = campos.dia?.value;
  const hora = horaElegida();
  const fecha = agendaActual.find(f => f.valor === dia) || agendaActual[0];
  const vigente = (!dia || fecha.valor === dia) && fecha.horas.includes(hora);

  // Mantener los controles mientras no cambien las opciones conserva el foco
  // y permite recorrer cada grupo con las teclas de dirección.
  if (campos.dia?.[0].value !== agendaActual[0].valor) {
    const conFoco = document.activeElement?.name === "dia";
    porId("dias").replaceChildren(...agendaActual.map(f => {
      const etiqueta = opcion("dia", f.valor, f === fecha, inicial(f.dia.slice(0, 3)));
      etiqueta.firstChild.setAttribute("aria-label",
        `${inicial(f.dia.slice(0, 3))} ${f.numero}, ${f.texto} de ${f.anio}`);
      const numero = document.createElement("strong");
      numero.textContent = f.numero;
      etiqueta.append(numero);
      return etiqueta;
    }));
    if (conFoco) porId("dias").querySelector(":checked").focus();
  }
  const horas = porId("horas");
  const intervalo = fecha.horas.join();
  if (horas.dataset.intervalo !== intervalo) {
    horas.replaceChildren(...fecha.horas.map(h => opcion("hora", h, vigente && h === hora, h)));
    horas.dataset.intervalo = intervalo;
  } else if (!vigente) {
    const seleccion = horas.querySelector(":checked");
    if (seleccion) seleccion.checked = false;
  }
  mostrarFecha(fecha);
  const ruta = "dibujos/" + servicio + ".svg";
  if (herramienta.getAttribute("src") !== ruta) {
    herramienta.classList.remove("ausente");
    herramienta.src = ruta;
  }
  return { fecha, vencida: Boolean(hora && !vigente) };
}

function error(campo, mensaje = "") {
  const aviso = porId("error-" + campo);
  aviso.textContent = mensaje;
  aviso.hidden = !mensaje;
  const controles = formulario.querySelectorAll('[name="' + campo + '"]');
  for (const control of controles) {
    if (mensaje) {
      control.setAttribute("aria-invalid", "true");
      control.setAttribute("aria-describedby", aviso.id);
    } else {
      control.removeAttribute("aria-invalid");
      control.removeAttribute("aria-describedby");
    }
  }
  return mensaje ? controles[0] : null;
}

function normalizar(texto) {
  return texto.trim().replace(/\s+/gu, " ");
}

function validar(campo) {
  const valor = campo === "hora" ? horaElegida() : campos[campo].value.trim();
  switch (campo) {
    case "servicio": return valor ? "" : "Elija un servicio.";
    case "dia": return valor ? "" : "Elija un día.";
    case "hora": return valor ? "" : "Elija una hora.";
    case "nombre":
      return [...valor].length >= 2 && [...valor].length <= 60
        ? "" : "Escriba un nombre de 2 a 60 caracteres.";
    case "telefono":
      return /^\+?[0-9 ()-]+$/.test(valor) && /^\d{8,15}$/.test(valor.replace(/\D/g, ""))
        ? "" : "Escriba de 8 a 15 dígitos. Puede usar espacios, guiones, paréntesis y un + al inicio.";
  }
}

herramienta.addEventListener("error", () => herramienta.classList.add("ausente"));
if (herramienta.complete && !herramienta.naturalWidth) herramienta.classList.add("ausente");

// Los campos de una sola línea eliminan los saltos al pegar y unirían los nombres.
campos.nombre.addEventListener("paste", evento => {
  const texto = evento.clipboardData?.getData("text");
  if (!texto || !/[\r\n]/.test(texto)) return;
  evento.preventDefault();
  campos.nombre.setRangeText(texto.replace(/\s+/gu, " "), campos.nombre.selectionStart,
    campos.nombre.selectionEnd, "end");
  campos.nombre.dispatchEvent(new Event("input", { bubbles: true }));
});

formulario.addEventListener("input", evento => {
  const campo = evento.target.name;
  if (!porId("error-" + campo).hidden) error(campo, validar(campo));
});

formulario.addEventListener("change", evento => {
  if (["servicio", "dia"].includes(evento.target.name)) {
    actualizar();
    if (!porId("error-hora").hidden) error("hora", validar("hora"));
  }
});

formulario.addEventListener("submit", evento => {
  evento.preventDefault();
  const enlace = porId("enlace");
  enlace.removeAttribute("href");
  const servicio = servicios[campos.servicio.value];
  const seleccion = servicio && campos.dia.value ? actualizar() : null;
  let primero;
  let errores = 0;
  for (const campo of ["servicio", "dia", "hora", "nombre", "telefono"]) {
    const mensaje = campo === "hora" && seleccion?.vencida
      ? "Esa hora ya pasó o queda menos de una hora. Revise el día y elija otra hora."
      : validar(campo);
    const invalido = error(campo, mensaje);
    if (invalido) errores++;
    if (!primero && invalido) primero = invalido;
  }
  porId("resumen").textContent = errores > 1 ? `Hay ${errores} campos por corregir.` : "";
  if (primero) {
    primero.focus();
    return;
  }

  const mensaje = [
    "Hola, quiero reservar una cita:",
    `Servicio: ${servicio.nombre} (${servicio.minutos} min, USD ${servicio.precio})`,
    "Día: " + seleccion.fecha.texto,
    "Hora: " + horaElegida(),
    "Nombre: " + normalizar(campos.nombre.value),
    "Teléfono: " + campos.telefono.value.trim(),
    "¿Está disponible?"
  ].join("\n");
  enlace.href = "https://wa.me/593989800199?text=" + encodeURIComponent(mensaje);
  enlace.click();
});

actualizar();
formulario.hidden = false;

'use strict';
const { createCanvas } = require('@napi-rs/canvas');
// Canvas API adapter for testing the actual browser bundle without a browser.
class HTMLCanvasElement {
  constructor() { this.canvas = createCanvas(10, 10); }
  get width() { return this.canvas.width; } set width(value) { this.canvas.width = value; }
  get height() { return this.canvas.height; } set height(value) { this.canvas.height = value; }
  getContext(type) { return this.canvas.getContext(type); }
  toDataURL(type) { return this.canvas.toDataURL(type); }
}
module.exports = { HTMLCanvasElement };

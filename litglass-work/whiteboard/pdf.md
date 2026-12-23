# PdfEditor

View a PDF, mark it up, sign it, and split or merge pages. It runs in the browser: the file is not uploaded anywhere.

```js
LitquidGlass.pdfEditor(host, { src: '/files/scope.pdf', name: 'scope.pdf',
  onSave: (bytes, fileName) => upload(fileName, bytes) });   // without onSave, the file downloads
```

Pass `data` (an ArrayBuffer) instead of `src`, or neither and use Open. `readOnly` leaves viewing and extracting.

- **Markup:** text boxes (Sans, Serif, Mono and Handwriting fonts), pen, highlight, box, circle, line, arrow. Select a mark to move it, change its style or delete it; double-click text to edit it.
- **Signature:** draw it or type it, then click the page. It is a picture of a signature, not a certificate-based digital signature.
- **Pages:** rotate, reorder (buttons or drag a thumbnail), delete, Merge another PDF, Extract the ticked pages, Split after a page.

Marks are written into the page when the file is saved, and cannot be edited after reopening it. A box or highlight does not redact: the text underneath stays in the file. Existing text cannot be edited. Form fields, bookmarks and links may not survive saving. Password-protected files are not opened. Text outside Western European characters is written as `?`.

Libraries (in `components/vendor/pdf`, loaded on first use): pdf.js (Apache 2.0), pdf-lib and fontkit (MIT), Caveat font (OFL).

# PhotoAlbum

A gallery you can flip through, with drawing and stickers on each photo.

```js
LitquidGlass.photoAlbum(host, { photos: [{ src: '/a.jpg', name: 'Lobby' }],
  onChange: photos => store(photos),            // order, names and marks
  onSave: (blob, fileName) => upload(blob) });  // without onSave, Download saves a PNG
```

- **Views:** thumbnails, or one photo at a time with arrows, arrow keys, swipe and a thumbnail strip.
- **Draw:** pen in any colour, fine to highlighter. Apple Pencil, finger or mouse.
- **Stickers:** ten built in. Drag to place; resize, turn or remove the selected one.
- **Order:** Earlier and Later, or drag a thumbnail card.

Marks are stored beside the photo, so the original is never changed. Download bakes them into a PNG. Nothing is uploaded: the host saves what `onChange` gives it, otherwise the album is lost on reload. Photos over 2400 px are reduced when added. `readOnly` leaves viewing and download.

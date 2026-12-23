# ListWidget

A condensed, interactive list of one table, made for to-dos. Sizes `s`, `m`, `l`, `xl`.

```js
LitquidGlass.listWidget(host, { size: 'm', label: 'Site to-dos', tableId: 'todo',
  filter: [{ column: 'list', value: 'Site' }], colour: '#2563eb' });
```

Pass `table` for your own rows or `source` for any Sheet data source. It uses the first checkbox column for done and a date column named Due or By for due dates. `filter` takes `is`, `not`, `contains`, `empty` and `before` (`'today'`). Ticking, renaming and adding write back to the table and its source. A Sheet or another widget on the same table id updates with it. It does not yet follow a DataTable on the same page.

People can pick the widget's colour and icon from the square beside its title; the choice is kept in that browser. Set `colour` and `icon` for the starting look, `pickLook: false` to hide the picker, and `onLook` to save the choice yourself.

A ticked item stays for 5 seconds (`linger`, in seconds), then leaves the list. **Always show completed** in the same menu, or `showDone: true`, keeps them.

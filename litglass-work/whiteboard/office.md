# OfficeViewer

Shows a Word, Excel or PowerPoint file through Office for the web. Read only.

```js
LitquidGlass.officeViewer(host, { src: 'https://contoso.sharepoint.com/:w:/s/jobs/…', title: 'Scope of works', height: 600 });
```

- A SharePoint or OneDrive for work link opens with the reader's own Microsoft sign-in.
- Any other link must be public: Microsoft's viewer downloads the file itself. Do not use it for private files.
- Local files and this preview cannot be shown; a page's security policy must allow framing `view.officeapps.live.com` or your SharePoint site.

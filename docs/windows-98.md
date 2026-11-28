# Windows 98 edition

The Windows 98 edition uses 98.css to present the homepage, projects, music, photos, and contact pages in a Windows 98 desktop. The TypeScript project lives in the sibling `jurinas-98-local` directory. Its build and dependencies are separate from this repository.

## Build and preview

From a local copy of `jurinas-98-local`, use Node.js 24 or later and run:

```sh
npm ci
npm run check
npm run build
python -m http.server 5198 --bind 127.0.0.1 --directory dist
```

Open [the local `/98/` preview](http://127.0.0.1:5198/98/). The build writes the five pages and their assets to the edition’s own `dist/98/` directory. The main site's build recreates its `dist/` directory, so a preview copied there needs to be copied again after rebuilding the main site.

## Desktop controls

- In Internet Explorer, use the Back and Forward buttons or their adjacent history menus. `Alt+Left` and `Alt+Right` also work. Switching pages keeps the browser window in place and restores the page's last scroll position when you return.
- In folders, use Back, Forward, and Up. `Alt+Left`, `Alt+Right`, and `Alt+Up` are the keyboard equivalents. `Backspace` also moves up one level.
- Right-click an empty part of the taskbar to arrange windows, change toolbars, or open taskbar properties. Right-click a task button to open the corresponding window's system menu.
- Click the tray speaker to adjust the volume or mute system sounds. Opening the panel and adjusting its controls are silent.
- Use **Start → Shut Down…** to shut down or restart. Restart shows the Windows 98 startup screen again. Shutdown requests that the browser close the tab and leaves the safe-to-turn-off screen visible if the browser blocks the request.

## References

- Interface library and fonts. [98.css v0.1.21](https://github.com/jdan/98.css)
- Cloud wallpaper, icons, and sound files. [98.js artwork](https://github.com/1j01/98/tree/master/images) · [98.js audio](https://github.com/1j01/98/tree/master/audio)
- Startup and shutdown screens, Internet Explorer 4, and the tray volume panel. [Windows 98 interface archive](https://guidebookgallery.org/screenshots/win98) · [Windows 98 SE volume controls](https://guidebookgallery.org/screenshots/volume#win98se)

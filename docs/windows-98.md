# Windows 98 edition

The Windows 98 edition shows the homepage, projects, music, photos, and contact pages on a Windows 98 desktop built with 98.css. Its TypeScript source is in the sibling `jurinas-98-local` directory, which has its own dependencies and build.

## Build and preview

In `jurinas-98-local`, with Node.js 24 or later, run:

```sh
npm ci
npm run check
npm run build
python -m http.server 5198 --bind 127.0.0.1 --directory dist
```

Then open [the local `/98/` preview](http://127.0.0.1:5198/98/). The build writes the five pages and their assets to `jurinas-98-local/dist/98/`. Building the main site recreates its own `dist/`, so copy `dist/98/` into it again after each main-site build.

## Desktop controls

- Internet Explorer has Back and Forward buttons, each with a history menu beside it, and `Alt+Left` and `Alt+Right` do the same. The window stays where it is when you change pages, and each page reopens at the scroll position you left it at.
- Folders have Back, Forward, and Up. The keys are `Alt+Left`, `Alt+Right`, and `Alt+Up`, and `Backspace` also goes up one level.
- Right-click the desktop for the Windows 98 menu: Active Desktop, Arrange Icons, Line up Icons, Refresh, Paste, Paste Shortcut, New, and Properties. New creates a folder, a shortcut, a bitmap, a text document, or a wave sound, and Properties opens Display Properties, where you can change the wallpaper.
- Right-click a desktop icon for its own menu. Each system icon has the commands it had in Windows 98, and the files you create can be renamed, copied, sent to the desktop as a shortcut, or deleted to the Recycle Bin. `F2` renames, `Delete` deletes, and `F5` refreshes. New files last until the page reloads.
- Shortcut menus underline one letter per command, and pressing that letter runs it. `Shift+F10` or the Menu key opens the menu for whatever has focus.
- Right-click an empty part of the taskbar to arrange windows, change toolbars, or open taskbar properties. Right-click a task button for that window's system menu.
- Click the tray speaker to change the volume or mute system sounds. The panel makes no sound while you use it.
- **Start → Shut Down…** shuts down or restarts. Restart plays the Windows 98 startup screen again. Shut down asks the browser to close the tab; if the browser refuses, the "safe to turn off" screen stays up.

## References

- Interface library and fonts: [98.css v0.1.21](https://github.com/jdan/98.css)
- Cloud wallpaper, icons, and sounds: [98.js artwork](https://github.com/1j01/98/tree/master/images) · [98.js audio](https://github.com/1j01/98/tree/master/audio)
- Startup and shutdown screens, Internet Explorer 4, and the tray volume panel: [Windows 98 interface archive](https://guidebookgallery.org/screenshots/win98) · [Windows 98 SE volume controls](https://guidebookgallery.org/screenshots/volume#win98se)

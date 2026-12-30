# Colour Studio

A client-side portrait editor. Choose photos from your device, select a concept and save the result. No account, server-side processing or installation is needed.

## Using the editor

1. Choose JPEG, PNG or WebP originals from one set. For camera RAW files, first export an sRGB JPEG.
2. Select **Gilded Lily** for the gold backdrop. It uses the Balanced profile. For **Candlelight**, select the orange or white background.
3. Compare **Original**, **Colour only** and **Retouched**. Check the face close-up, especially for tilted poses. If needed, choose **Set points** and tap the centres of both eyes from left to right, then the middle of the lips.
4. Save a full-resolution PNG or a JPEG up to 3,000 pixels on the longest side. **Save all** applies the current settings to every selected photo and downloads a ZIP. If a device struggles with large images, use JPEG or smaller batches.

The preview tabs only change what is shown. Downloads use the retouched view. Choose **Zero all retouching** for a colour-only export. The editor targets one face per image and does not reshape faces or bodies. If it cannot locate a face, only whole-photo adjustments are applied until points are set.

## Privacy and operation

Processing runs in the browser. The site contains the editor, colour tables and a face detector. It does not include example portraits, analytics or a photo upload service. Closing or refreshing the page discards the current session. The hosting provider receives normal requests for the static site files.

The site is plain HTML, CSS and JavaScript. Serve this directory with a static web server or enable GitHub Pages from the root of the main branch. No build step or third-party scripts are required.

Face detection uses YuNet from OpenCV Zoo. The model copyright and MIT licence are included in detector.js.

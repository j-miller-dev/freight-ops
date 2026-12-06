# freightOps photo helper (Windows)

Sends camera photos from a depot PC to freightOps. Put photos in a folder; they
appear on the **Trailer photos** page, ready to be sorted into trailers.

## Set up (once per depot PC)

1. **Make a key** (a developer or admin, on the server):
   `php artisan photo-drop:key "Melbourne dock office"`
   It prints the key once. Copy it. To stop a PC sending, revoke it:
   `php artisan photo-drop:key "Melbourne dock office" --revoke`
2. On the PC, make a folder `C:\FreightOpsPhotos` and copy these two files into it:
   `freightops-photo-drop.ps1` and `freightops-photo-drop.config.example.json`.
3. Rename the example file to `freightops-photo-drop.config.json` and paste the
   key into it. The `folder` is where photos get dropped (the helper makes it).
4. Test it: open PowerShell in `C:\FreightOpsPhotos` and run
   `powershell -ExecutionPolicy Bypass -File .\freightops-photo-drop.ps1 -Once`
   Copy a photo into `Drop` first. It should say `Sent ...`, and the photo
   moves to `Sent`.
5. Make it start by itself when someone signs in (run once, in PowerShell):
   ```
   schtasks /Create /SC ONLOGON /TN "freightOps photo helper" /TR "powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File C:\FreightOpsPhotos\freightops-photo-drop.ps1"
   ```

## Every day

Put the camera's SD card in the PC and copy the photos into `C:\FreightOpsPhotos\Drop`
(any sub-folders are fine). Then open **Trailer photos** on freightOps and press
**Load N from the depot folder**.

## Notes

- Only `.jpg` and `.jpeg` files are sent. A photo already sent, or already on a
  trailer, is not stored twice, so copying the card again is harmless.
- If the connection drops the helper keeps trying. Progress is in `helper.log`
  beside the `Drop` folder.
- The key lets a PC add photos to the waiting list and nothing else.
- Written for Windows PowerShell 5.1 (built into Windows 10 and 11). It has
  been checked by reading only, not run on a Windows PC yet.

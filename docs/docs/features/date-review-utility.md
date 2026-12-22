# Review dates utility

Immich comes with a review dates utility to help you correct assets with a wrong date. Assets can lose their original date, for example when they are copied, exported or sent through a messenger, but many file names still contain it. The utility compares the date in the file name with the date Immich uses and lists every asset where the day is different. It can be found [here](https://my.immich.app/utilities/date-review).

Only assets you own are listed.

## Reviewing dates

The review dates page shows the assets in batches of a day, week, month or year, sorted by the date in the file name. For each asset, you can choose whether to **Change** or **Keep** its current date by selecting the image. Use **Edit** to enter a different date.

The button at the top right of the batch changes the selected dates and opens the next batch. The change can be undone from the message that appears afterwards. Assets that keep their date stay in the list.

Changed dates are also written to a [sidecar](/features/xmp-sidecars) file.

### Automatic preselection

Immich automatically preselects which dates to change, based on how far the two dates are apart. The limit can be changed in the menu next to **Select keep all**:

- **A week or more off** is the default. Large differences are typical for assets that lost their date.
- **A week or less off** and similar options select small differences, which are typical for assets that were saved a few days after they were taken.

:::warning
**Change all** changes the date of every listed asset in all batches, including assets set to **Keep**.
:::

## Supported file names

| Type                       | Example                            |
| -------------------------- | ---------------------------------- |
| Date and time              | `IMG_20240611_143012.jpg`          |
| Date and time, separated   | `signal-2024-06-15-134455.jpg`     |
| Date only                  | `IMG-20240612-WA0007.jpg`          |
| Pixel (UTC)                | `PXL_20240618_071530123.jpg`       |
| Day or month first         | `11.06.2024.jpg`, `06-13-2024.jpg` |
| Day or month first, joined | `12242013.jpg`                     |
| Two-digit year             | `22-04-06 15-21-03 2160.jpg`       |
| Unix time in milliseconds  | `FB_IMG_1718108412345.jpg`         |

If the file name contains no time, 12:00 is used.

Some dates, such as `06-11-2024`, can be read with the day or the month first. If one of the two readings matches the current date, the item is not listed. Otherwise, the locale from your app settings decides. Dates with dots are read with the day first.

# Review Dates Utility

Photos and videos can lose their original date, for example when they are copied, exported or sent through a messenger. Many file names still contain it. The review dates utility lists the items whose file name contains a different day than the date Immich uses, and lets you apply the date from the file name.

Open it from **Utilities > Review dates**. Only items you own are listed.

## Reviewing dates

Items are sorted by the date in their file name and shown in batches of a day, week, month or year.

Each item is set to either **Change** or **Keep**. Select an image to switch between the two, or select **Edit** to choose a different date. The arrow next to **Edit** restores the date from the file name.

The menu next to **Select keep all** controls which items start with **Change**, based on how far the two dates are apart:

- **A week or more off** (default) selects large differences, which are typical for items that lost their date.
- **A week or less off** selects small differences, which are typical for items that were saved a few days after they were taken.

The button at the top right of the batch applies your selection and opens the next batch. You can undo the change from the message that appears afterwards. Items you keep are not changed and stay in the list.

:::warning
**Change all** changes every listed item in all batches, including items set to **Keep**.
:::

## Supported file names

| Type                       | Example                              |
| -------------------------- | ------------------------------------ |
| Date and time              | `IMG_20240611_143012.jpg`            |
| Date and time, separated   | `signal-2024-06-15-134455.jpg`       |
| Date only                  | `IMG-20240612-WA0007.jpg`            |
| Pixel (UTC)                | `PXL_20240618_071530123.jpg`         |
| Day or month first         | `11.06.2024.jpg`, `06-13-2024.jpg`   |
| Day or month first, joined | `12242013.jpg`                       |
| Two-digit year             | `22-04-06 15-21-03 2160.jpg`         |
| Unix time in milliseconds  | `FB_IMG_1718108412345.jpg`           |

If the file name contains no time, 12:00 is used.

Some dates, such as `06-11-2024`, can be read with the day or the month first. If one of the two readings matches the current date, the item is not listed. Otherwise, the locale from your app settings decides. Dates with dots are read with the day first.

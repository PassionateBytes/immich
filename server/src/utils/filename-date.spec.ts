import { describe, expect, it } from 'vitest';
import { getFilenameDate } from 'src/utils/filename-date.js';

const now = new Date('2026-12-22T12:00:00.000Z');

describe(getFilenameDate.name, () => {
  it.each([
    ['IMG_20240611_184203.jpg', '2024-06-11T18:42:03.000Z'],
    ['20240611184203.jpg', '2024-06-11T18:42:03.000Z'],
    ['VID_20240611_184203123.mp4', '2024-06-11T18:42:03.000Z'],
    ['Screenshot_20240611-184203_Maps.jpg', '2024-06-11T18:42:03.000Z'],
    ['Screenshot 2024-06-11 at 18.42.03.png', '2024-06-11T18:42:03.000Z'],
    ['Screenshot 2024-06-11 at 6.42.03 PM.png', '2024-06-11T18:42:03.000Z'],
    ['Screenshot 2024-06-11 at 12.42.03 AM.png', '2024-06-11T00:42:03.000Z'],
    ['signal-2024-06-11-18-42-03.jpg', '2024-06-11T18:42:03.000Z'],
    ['Foto 11.06.2024 18.42.03.jpg', '2024-06-11T18:42:03.000Z'],
    ['20230101 edit of 20240611_184203.jpg', '2024-06-11T18:42:03.000Z'],
  ])('should read the date and time of %s', (name, expected) => {
    expect(getFilenameDate(name, now)).toMatchObject({ value: new Date(expected), hasTime: true, isUtc: false });
  });

  it.each([['IMG-20240611-WA0007.jpg'], ['scan_2024-06-11.jpg'], ['11.06.2024.jpg'], ['IMG_20240611_994203.jpg']])(
    'should use noon for %s',
    (name) => {
      expect(getFilenameDate(name, now)).toMatchObject({
        value: new Date('2024-06-11T12:00:00.000Z'),
        hasTime: false,
        isUtc: false,
      });
    },
  );

  it.each([
    ['PXL_20240611_224203123.jpg', '2024-06-11T22:42:03.000Z'],
    ['FB_IMG_1718145723000.jpg', '2024-06-11T22:42:03.000Z'],
    ['mmexport1718145723000.jpg', '2024-06-11T22:42:03.000Z'],
  ])('should treat %s as UTC', (name, expected) => {
    expect(getFilenameDate(name, now)).toMatchObject({ value: new Date(expected), hasTime: true, isUtc: true });
  });

  it.each([
    ['DSC_4100.jpg'],
    ['IMG_20241399_120000.jpg'],
    ['20250230_101500.jpg'],
    ['a3f49b2c-2024-4611-8b1e-20240611aaaa.jpg'],
    ['d41d8cd98f00b20420240611998ecf84.jpg'],
    ['order-120240611.jpg'],
    ['IMG_29991231_235959.jpg'],
    ['4000x3000_edit.jpg'],
    [''],
  ])('should find no date in %s', (name) => {
    expect(getFilenameDate(name, now)).toBeUndefined();
  });

  it.each([
    ['IMG_20240611_184203.jpg', '20240611_184203'],
    ['IMG-20240611-WA0007.jpg', '20240611'],
    ['FB_IMG_1718145723000.jpg', '1718145723000'],
    ['Foto 11.06.2024 18.42.03.jpg', '11.06.2024 18.42.03'],
  ])('should locate the date in %s', (name, expected) => {
    const { start, end } = getFilenameDate(name, now)!;
    expect(name.slice(start, end)).toBe(expected);
  });
});

# Changelog

## 1.1.0

- Added a time bar below each usage bar in the tooltip. Five hourly segments or seven daily segments fill as time passes, making it easier to compare your remaining allowance with the time left until reset. [Issue 14](https://github.com/vasva/codex-usage-monitor/issues/14)

## 1.0.1

- Fixed an issue where the status bar could stay at `5h --% | w --%` after a plan change. The monitor now reconnects automatically after three consecutive failed readings, so you can keep VS Code open. [Issue 11](https://github.com/vasva/codex-usage-monitor/issues/11)

## 1.0.0

- Choose whether the status bar shows the five-hour limit, the weekly limit, or both.
- Set separate warning and critical thresholds for each limit. By default, the indicator turns orange below 25% remaining and red below 10%.

## 0.0.7

- Updated the Marketplace extension ID to `vasvasnr.bm-codex-usage-monitor` and included the MIT license.

## 0.0.6

- Simplified the extension description by moving development instructions out of the overview.

## 0.0.5

- Updated the screenshot in the extension overview.

## 0.0.4

- Updated how the tooltip displays reset times and added a screenshot and project link to the overview.

## 0.0.3

- Updated the extension icon to the WESTBOHEMIA logo.

## 0.0.2

- Renamed the extension to **bm.Codex Usage Monitor**.

## 0.0.1

- Added a status bar indicator and tooltip showing remaining Codex usage and reset times.

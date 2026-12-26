/** `format`: money, dates, times, numbers and lists in the app's language, country, currency and zone. */
import { app } from '@generated/app';
import { host } from '../moving/host';
import { createFormat } from './format-core';
import { language, zone } from './language';

export const format = createFormat({
  language, zone, country: app.country, currency: app.currency, today: () => host.today(),
});

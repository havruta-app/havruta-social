# לוח הבקרה

כל ההגדרות בתיקייה `config/`. פותחים את הקובץ ב-GitHub, לוחצים על העיפרון, משנים שורה ולוחצים **Commit changes**. תוך דקה-שתיים [Checks](https://github.com/havruta-app/havruta-social/actions/workflows/checks.yml) מסמן ירוק, או כותב מה לא תקין. אפשר גם פשוט לכתוב ל-Claude מה לשנות.

**שינוי משפיע על מה שייווצר מעכשיו** (ראשון ורביעי ב-9:07). מה שכבר בתור נשאר, חוץ מטענה שביטלתם: היא נעצרת מיד.

| רוצה | קובץ | מה משנים |
|---|---|---|
| **פחות או יותר פרסומים** | [studio.json](config/studio.json) | `slots`: מוחקים או מוסיפים שעה. למשל `"mon": ["12:37"]` הוא ריל אחד ביום שני |
| **יום בלי פרסום** | [studio.json](config/studio.json) | שורה ב-`blackouts`: `{"from": "2027-06-01T00:00", "to": "2027-06-02T00:00", "why": "..."}` |
| **לעצור הכול עכשיו** | [Variables](https://github.com/havruta-app/havruta-social/settings/variables/actions) | `PUBLISH_ENABLED` ל-`false` |
| **פיצ׳ר עלה לאתר** (מיזוג ל-main) | [product_truth.json](config/product_truth.json) | `"status": "dev"` ל-`"status": "live"`, ומעדכנים `app_version` |
| **פיצ׳ר ירד מהאתר** | [product_truth.json](config/product_truth.json) | `"status": "off"`. גם מה שכבר בתור ומראה אותו לא יעלה |
| **יומן Google תוקן** | [product_truth.json](config/product_truth.json) | מוחקים את השורה הראשונה ב-`banned_claims` |
| **אוניברסיטה חדשה נבדקה** | [product_truth.json](config/product_truth.json) | מוסיפים ל-`moodle_line`, ומוחקים את השם שלה מ-`banned_claims` |
| **Trial Reels** | [studio.json](config/studio.json) | `"trial_reels_enabled": true`. רק אחרי שהאפשרות מופיעה באפליקציה של אינסטגרם |
| **לכבות נושא** | [tracks.json](config/tracks.json) | `"enabled": false` ליד המסלול |
| **יותר או פחות מנושא אחד** | [tracks.json](config/tracks.json) | `max_weekly_share` (0.30 הוא 30%) |
| **צבעים וגופנים** | [themes.json](config/themes.json) | `marker` הוא צבע ההדגשה, `bg` הרקע, `pill` הכפתור |
| **לכבות תבנית** | [registry.json](generators/registry.json) | `"enabled": false` ליד התבנית |
| **מוזיקה חלשה או חזקה יותר** | [studio.json](config/studio.json) | `bed_db`: ‎-17 היום. ‎-20 חלש יותר, ‎-14 חזק יותר |
| **מה נחשב הצלחה** | [algo.json](config/algo.json) | `score`: כמה שווה שיתוף, שמירה, תגובה, לייק |

**תבנית חדשה:** תיקייה `generators/<שם>/` עם `index.cjs` (איך זה נראה) ו-`spec.json` (אילו טקסטים צריך), ושורה ב-`generators/registry.json`. זה הכול, השאר מתעדכן לבד. הכי פשוט: לכתוב ל-Claude "תוסיף תבנית שנראית ככה".

**קליפ חדש מהאתר:** `node tools/record_clips.cjs <שם>`. אחרי עיצוב מחדש באתר, בלי שם, זה מצלם את כולם מחדש.

[מה בתור](https://havruta-app.github.io/havruta-social/) · [מה עבד ומה לא](learnings.md) · [תקלות פתוחות](https://github.com/havruta-app/havruta-social/issues)

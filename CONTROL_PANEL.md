# לוח הבקרה

כל ההגדרות בתיקייה `config/`. פותחים את הקובץ ב-GitHub, לוחצים על העיפרון, משנים שורה ולוחצים **Commit changes**. תוך דקה-שתיים [Checks](https://github.com/havruta-app/havruta-social/actions/workflows/checks.yml) מסמן ירוק, או כותב מה לא תקין. אפשר גם פשוט לכתוב ל-Claude מה לשנות.

**שינוי משפיע על מה שייווצר מעכשיו** (ראשון ורביעי ב-9:07). מה שכבר בתור נשאר, חוץ מטענה שביטלתם: היא נעצרת מיד.

## רילס בקול שלכם (10 בשבוע)

1. [דוח Insights ודורות](https://havruta-app.github.io/havruta-social/#report): לוחצים **העתק דוח ל-Gemini** ומדביקים ב-Gemini.
2. לכל ריל מכינים תיקייה: `voice.m4a` (הקלטה רגילה מהטלפון), `scene_1.png`, `scene_2.png`, `scene_3.png`, `meta.json` (מ-Gemini).
3. [לוחצים כאן להעלאה](https://github.com/havruta-app/havruta-social/upload/inbox/inbox), גוררים את כל התיקיות מהמחשב, ואז **Commit changes**. זהו.
4. תוך שעה-שעתיים הם בתור (ריל לדקה וחצי-שלוש). מה שלא התקבל נפתח כ-[תקלה](https://github.com/havruta-app/havruta-social/issues) עם הסיבה.
5. שימו לב: הריפו ציבורי, אז גם ההקלטה הגולמית ציבורית. לא אומרים בה שמות או פרטים פרטיים, ובתמונות אין לוגואים, אנשים אמיתיים או מסכים אמיתיים. לבדיקה בלי פרסום: שם תיקייה שמתחיל ב-`_test`.

## הדרך הקלה: לחיצה כפולה (בתיקייה C:\havruta-social)
1. שמים ב-`inbox\<שם>` את `meta.json` (ג׳מיני כותב) ואת ההקלטה `voice.m4a`.
2. `TEST-ONE.bat` — מוריד מה שחסר (פעם ראשונה כ-39GB), מצייר, ומנפיש קטע אחד לבדיקה.
3. `MAKE-REEL.bat` — מצייר, מנפיש הכול ומצלם. הסרטון נפתח ב-`.out-voice`. **לא מפרסם.**
4. ציור או תנועה לא טובים? מוחקים את `scene_2.png` (או `scene_2.mp4`) ומריצים שוב.

## על המחשב בבית (RTX 3060)

1. פעם אחת: `git clone https://github.com/havruta-app/havruta-social`, ואז בתוך התיקייה `npm ci`, `npx playwright install chromium`, `pip install -r requirements-local.txt`. צריך גם Node, Python, Git, FFmpeg ו-[ComfyUI Portable](https://github.com/comfyanonymous/ComfyUI/releases) עם [flux1-schnell-fp8](https://huggingface.co/Comfy-Org/flux1-schnell/resolve/main/flux1-schnell-fp8.safetensors) בתיקייה `models/checkpoints`.
2. `npm run check:gpu` אומר בירוק ואדום מה חסר.
3. שמים תיקייה ב-`inbox/` (הקלטה ו-`meta.json` עם `scene_prompt` לכל איור), מפעילים `run_nvidia_gpu.bat`, ואז `npm run reels:local -- --preview`. בלי `--preview` זה נכנס לתור.
4. ציור מחדש: `npm run reels:local -- --preview --regen scene_2`. דגימות הקול נשמרות רק אצלכם, ב-`training/`.

| רוצה | קובץ | מה משנים |
|---|---|---|
| **פחות או יותר פרסומים** | [studio.json](config/studio.json) | `slots`: מוחקים או מוסיפים שעה. למשל `"mon": ["12:37"]` הוא ריל אחד ביום שני |
| **יום או שעות בלי פרסום** | [calendar_moments.json](config/calendar_moments.json) | שורה ב-`hard_blackout_windows`: `{"from": "2027-06-01T00:00", "to": "2027-06-02T00:00", "why": "..."}` |
| **להוסיף טרנד או מם חם** | [calendar_moments.json](config/calendar_moments.json) | `"manual_trends": ["המם של ... בגרסת תקופת מבחנים"]`. נכנס בריצה הבאה, פעם אחת |
| **להוסיף חג או מועד** | [calendar_moments.json](config/calendar_moments.json) | שורה ב-`cultural_and_academic_moments`: `{"id": "שם_באנגלית", "name": "...", "from": "2027-09-01", "ideas": ["..."]}` |
| **עמוד חדש למכ״ם התגובות** | [radar.json](config/radar.json) | מוסיפים או מוחקים שם ב-`accounts` (בלי @). רק עמוד עסקי או יוצר; אחר פשוט ידולג |
| **ניסוחי התגובות** | [radar_replies.json](config/radar_replies.json) | מוסיפים או מוחקים שורה. בלי קישורים ובלי להזכיר את חברותא |
| **לכבות את המכ״ם** | [radar.json](config/radar.json) | `"enabled": false` |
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

**מכ״ם תגובות (60 שניות ביום):** [הטאב בדף התצוגה](https://havruta-app.github.io/havruta-social/#radar). מעתיקים תגובה, פותחים את הפוסט, מדביקים. אתם כותבים בעצמכם; המערכת אף פעם לא מגיבה, לא עושה לייק ולא עוקבת.

[מה בתור](https://havruta-app.github.io/havruta-social/) · [מה עבד ומה לא](learnings.md) · [תקלות פתוחות](https://github.com/havruta-app/havruta-social/issues)

# bio-attend

Receives punches from the eSSL face device (ADMS push) and gives the admin panel login/logout
times per employee.

```
eSSL device ──HTTP──▶ nginx :80 /iclock/ ──▶ bio-attend 127.0.0.1:4000 ──▶ MongoDB
                                                      ▲
                       admin panel backend ───────────┘  /api/attendance/*  (x-api-key)
```

It listens on the same address as the test probe (`127.0.0.1:4000`), so the nginx file
`/etc/nginx/conf.d/essl-adms.conf` you already created needs no change.

## Deploy on the VPS

Do one step at a time. Each block can be pasted as is.

### 1. Copy the code to the VPS

On your Windows PC, in this folder (PowerShell):

```powershell
ssh root@217.196.51.91 "mkdir -p ~/bio-attend"
scp -r src scripts package.json package-lock.json ecosystem.config.js .env.example .env root@217.196.51.91:~/bio-attend/
```

This also copies `.env`, which holds the MongoDB connection string and the API key.
If you copied `.env`, skip steps 2 and 3.

### 2. Check MongoDB (on the VPS)

```bash
mongosh --quiet --eval "db.runCommand({ ping: 1 })"
```

- `{ ok: 1 }` means MongoDB is running on the VPS with no login. Go to step 3.
- An authentication error, or your other apps use MongoDB Atlas: you need that connection
  string in step 3. It is the `MONGO_URI` / `MONGODB_URI` value in one of your other apps' `.env` files.
- `command not found`: MongoDB is not on this VPS. Use an Atlas connection string, or install MongoDB first.

### 3. Create the settings file

```bash
cd ~/bio-attend
[ -f .env ] || { cp .env.example .env; sed -i "s/^API_KEY=.*/API_KEY=$(openssl rand -hex 32)/" .env; }
chmod 600 .env
grep API_KEY .env
```

Keep the `API_KEY` value that is printed. The admin panel needs it later.

If MongoDB needs a login or is on Atlas, open the file with `nano .env` and change the `MONGODB_URI`
line. Keep `/bioattend` as the database name at the end, so this data stays separate from your
other apps. A password containing `@`, `:`, `/` or `#` must be URL-encoded (`@` becomes `%40`).

### 4. Install and allow the device

```bash
cd ~/bio-attend
npm install --omit=dev
npm run add-device -- NCD8241501996 "Office face device"
```

The database, collections and indexes are created automatically.

`NCD8241501996` was read from a blurry photo. Confirm it on the device under
Main Menu → System Info → Device Info. If it is different, run `add-device` again with the right one.

### 5. Replace the probe with the real service

```bash
pm2 delete adms-probe
cd ~/bio-attend && pm2 start ecosystem.config.js && pm2 save
pm2 logs bio-attend --lines 20
```

You should see `bio-attend listening on 127.0.0.1:4000` and `[db] connected`.

### 6. Check it

```bash
curl "http://217.196.51.91/iclock/cdata?SN=NCD8241501996"
```

This should print `GET OPTION FROM: NCD8241501996 ...`. Then show your face to the device and watch
`pm2 logs bio-attend`. A line like this means punches are being saved:

```
[adms] NCD8241501996: received 1 punches, 1 new
```

On its first connection the device uploads its whole stored history, so the first number can be large.

If the log says `rejected unknown device SN="..."`, that is the device's real serial number.
Run step 4's `add-device` with it and wait a minute.

Read today's attendance (replace the key and date):

```bash
curl -H "x-api-key: YOUR_API_KEY" "http://127.0.0.1:4000/api/attendance/daily?date=2026-12-03"
```

## API for the admin panel

All requests need the header `x-api-key: <API_KEY from .env>`.

nginx only forwards `/iclock/` to this service, so the API is reachable only from the VPS itself.
Call it from the admin panel's **backend** at `http://127.0.0.1:4000`, never from browser code:
the key would be visible to anyone who opens the page.

| Request | Gives |
| --- | --- |
| `GET /api/attendance/daily?date=YYYY-MM-DD&page=1&limit=50` | Everyone who punched that day |
| `GET /api/attendance/employee/:empCode?from=YYYY-MM-DD&to=YYYY-MM-DD` | One employee, day by day |
| `GET /api/attendance/punches?emp_code=101&date=YYYY-MM-DD` | Every punch of one employee on one day |
| `GET /api/attendance/devices` | Device list with `online` (seen in the last 2 minutes) |

A daily row:

```json
{
  "emp_code": "101",
  "work_date": "2026-12-03",
  "first_in": "2026-12-03T03:42:44.000Z",
  "last_out": "2026-12-03T13:10:02.000Z",
  "login_time": "09:12:44",
  "logout_time": "18:40:02",
  "punch_count": 3,
  "worked_minutes": 567
}
```

- `login_time` / `logout_time` are office time (IST). `first_in` / `last_out` are the same instants in UTC.
- `logout_time` is `null` while the employee has punched only once that day.
- `emp_code` is the **User ID on the device**. Match it to the employee in your panel
  (store the device User ID against each employee).
- Employees who did not punch have no row. To show "absent", compare against the panel's employee list.

## How login and logout are decided

The first punch of the day is the login and the last punch is the logout. The device's own
in/out flag is stored (`punch_state`) but not used, because staff rarely press the In/Out key.

A night shift that crosses midnight is split across two dates by this rule.

## Tests

```bash
npm test
```

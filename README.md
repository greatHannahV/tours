# Tours

A tour booking website. Visitors browse tours, sign up, book a date and pay, leave reviews and save favourite tours. Administrators manage tours, users, reviews and bookings.

Built with Node.js, Express, MongoDB (Mongoose), Pug templates and Stripe.

## How to test the site

Payments run in Stripe **test mode**. No real money is taken.

### 1. Create an account

1. Click **Sign up** in the top right corner.
2. Enter your name, a real email address and a password of at least 8 characters.
3. Open the email "Please confirm your email address" and click **Confirm email address**. The link works for 24 hours.
4. You are now logged in. Logging in before confirming the email is refused.

### 2. Look at a tour

1. On the home page, click **Details** on any tour.
2. The page shows the tour facts, guides, photos, a map and reviews.
3. Use the round arrows on the left and right of the reviews to move through them.

### 3. Save a favourite

1. On a tour page, click **Add to favourites**. The button changes to **Remove from favourites**.
2. Open your account (click your name, top right) and choose **My favourites**. The tour is listed there.

### 4. Book a tour

1. At the bottom of a tour page, choose a date. Each date shows how many spots are left.
2. Click **Book tour now!**. You are sent to the Stripe payment page.
3. Pay with the Stripe test card:

   | Field | Value |
   | --- | --- |
   | Card number | `4242 4242 4242 4242` |
   | Expiry date | any date in the future |
   | CVC | any 3 digits |
   | Name and postcode | anything |

4. After paying you return to the home page. The tour is now under **My bookings** in your account.

What to check after booking:

- The booking section is gone from that tour's page. A tour can be booked only once per user.
- The date you booked has one spot fewer for other users.
- When a date is full it is shown as "sold out" and cannot be chosen.

### 5. Write a review

1. Open the page of a tour you have booked. A **Leave a review** form is shown where the booking section was.
2. Choose a rating, write a text and click **Submit review**.
3. Open **My reviews** in your account to change or delete the review.

A tour you have not booked has no review form.

### 6. Account settings

In your account under **Settings** you can change your name, email address and photo, and change your password. Changing the password logs out your other devices.

### 7. Staying logged in

You stay logged in for 30 days without typing the password again. Click **Log out** to end the session.

### 8. Two-factor login (optional)

Two-factor login is switched on through the API, for example with Postman, while logged in:

1. `POST /api/v1/users/2fa/setup` returns a `secret`.
2. Add the secret to an authenticator app (Google Authenticator: "Enter a setup key").
3. `POST /api/v1/users/2fa/enable` with `{ "code": "<6 digits from the app>" }`.

From then on the login form asks for a 6-digit code after the password. Switch it off with `POST /api/v1/users/2fa/disable` and a valid code.

### 9. Administrator pages

These need an account with the `admin` role. A new account always has the `user` role.

In the account menu, under **Admin**, there are four pages: **Manage tours**, **Manage users**, **Manage reviews** and **Manage bookings**. On each page you can:

- see the list,
- add a new entry with **Add new**,
- change an entry with **Edit**,
- remove an entry with **Delete**.

Deleting a booking gives its spot back to the tour date.

## Good to know

- On free hosting the site sleeps when nobody uses it. The first page can take up to a minute to load.
- Uploaded profile photos can disappear when the site restarts.
- Tour dates in the sample data are in the past. They can still be booked.
- The API allows 100 requests per hour from one address. If you get "Too many requests", wait an hour.

## Main API routes

All routes start with `/api/v1`.

| Route | What it does |
| --- | --- |
| `POST /users/signup` | Create an account and send the confirmation email |
| `POST /users/login` | Log in |
| `POST /users/login/2fa` | Second login step when two-factor is on |
| `POST /users/refresh` | Exchange a refresh token for new tokens |
| `GET /users/logout` | Log out |
| `GET /tours`, `GET /tours/:id` | List tours, get one tour |
| `POST`, `DELETE /tours/:tourId/favourite` | Add or remove a favourite |
| `GET /users/me/favourites` | Your favourite tours |
| `GET /bookings/checkout-session/:tourId/:dateId` | Start a payment for one tour date |
| `POST /tours/:tourId/reviews` | Review a tour you booked |
| `PATCH`, `DELETE /reviews/:id` | Change or delete your own review |
| `GET /tours/:tourId/bookings`, `GET /users/:userId/bookings` | Bookings of a tour or a user (admin, lead guide) |

## Run it on your computer

You need Node.js 20 or newer and a MongoDB database.

1. Install the packages:

   ```
   npm install
   ```

2. Create a file `config.env` in the project folder:

   ```
   NODE_ENV=development
   PORT=3000
   DATABASE=<MongoDB connection string, with <PASSWORD> where the password goes>
   DATABASE_PASSWORD=<database password>
   JWT_SECRET=<long random text>
   EMAIL_HOST=<SMTP host, for example Mailtrap>
   EMAIL_PORT=<SMTP port>
   EMAIL_USERNAME=<SMTP user>
   EMAIL_PASSWORD=<SMTP password>
   EMAIL_FROM=<sender email address>
   STRIPE_SECRET_KEY=<Stripe test secret key>
   MAPBOX_ACCESS_TOKEN=<Mapbox token, for the map>
   ```

   In production, `SENDGRID_USERNAME` and `SENDGRID_PASSWORD` are used for email instead of the `EMAIL_HOST` settings.

3. Start the site and open `http://localhost:3000`:

   ```
   npm run dev
   ```

4. After changing files in `public/js`, rebuild the browser script:

   ```
   npm run build:js
   ```

To load the sample tours, users and reviews into an empty database, run `node dev-data/data/import-dev-data.js --import`.

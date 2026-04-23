# Byapar API Contract

This document provides detailed information about the Byapar API endpoints, request/response formats, and authentication requirements.

## 🔐 Authentication

Most endpoints require authentication via a Firebase ID Token.

- **Header**: `Authorization: Bearer <ID_TOKEN>`
- **Token Type**: Firebase ID Token (JWT)

---

## 🚦 Rate Limiting

Sensitive endpoints are protected by an IP-based rate limiter.
- **Applied to**: `/refresh-token`
- **Limit**: 1 request every 10 seconds (0.1 RPS) with a burst of 3.
- **Error**: Returns `429 Too Many Requests` when exceeded.

---

## 🏥 Health Check

### `GET /health`
Verify if the server is running.

- **Authentication**: None
- **Response**:
    - `status` (string): The health status.
- **Example Response**:
    ```json
    {
      "status": "ok"
    }
    ```
- **Possible Errors**:
    - `500 Internal Server Error`: Server is unhealthy or database is unreachable.

---

## 🔑 Authentication Endpoints

> [!NOTE]
> OTP sending and verification are now handled directly by the **Firebase Client SDK** in the mobile app. The backend only handles token verification and user profile management.

### `POST /refresh-token` (Optional)
Exchanges a refresh token for a new ID token. Note: Firebase SDK usually handles this automatically.

- **Authentication**: None (Rate Limited)
- **Request Parameters**:
    - `refresh_token` (string, Required): The refresh token received from Firebase.
- **Response**:
    - `session_token` (string): The new Firebase ID Token.
    - `refresh_token` (string): A new or same refresh token.
- **Example Request**:
    ```json
    {
      "refresh_token": "AMf-v..."
    }
    ```
- **Example Response**:
    ```json
    {
      "session_token": "eyJhbG...",
      "refresh_token": "AMf-v..."
    }
    ```
- **Possible Errors**:
    - `400 Bad Request`: Invalid JSON body.
    - `401 Unauthorized`: Invalid or expired refresh token.
    - `429 Too Many Requests`: Rate limit exceeded.

---

## 👤 User Management

### `GET /get-user`
Retrieves current user details and associated businesses.

- **Authentication**: Required
- **Response**:
    - `new_user` (boolean): `true` if the user is verified by Firebase but doesn't exist in our DB (must call `/create-user`).
    - `user_details` (object, Optional): Present if `new_user` is `false`.
    - `associated_businesses` (array): List of businesses. Always returns `[]` if no businesses or new user.
- **Example Response (New User)**:
    ```json
    {
      "new_user": true,
      "associated_businesses": []
    }
    ```
- **Example Response (Existing User)**:
    ```json
    {
      "new_user": false,
      "user_details": {
        "id": 1,
        "phone_number": "+919876543210",
        "name": "John Doe",
        "role": "owner",
        "user_status": "active"
      },
      "associated_businesses": [
        {
          "id": 10,
          "name": "Doe Jewels",
          "business_type": "Retail",
          "db_name": "biz_10_doe_jewels"
        }
      ]
    }
    ```
- **Possible Errors**:
    - `401 Unauthorized`: Missing or invalid ID token.
    - `500 Internal Server Error`: Database query failure.

### `POST /create-user`
Registers a new user after Firebase entry.

- **Authentication**: Required
- **Request Parameters**:
  - `name` (string, Required): Full name of the user.
- **Response**:
  - `status` (string): "success".
- **Example Request**:
    ```json
    {
      "name": "John Doe"
    }
    ```
- **Example Response**:
    ```json
    {
      "status": "success"
    }
    ```
- **Possible Errors**:
  - `400 Bad Request`: Missing name or invalid JSON.
  - `401 Unauthorized`: Missing or invalid ID token.
  - `500 Internal Server Error`: Database insertion failure.

### `POST /invite-user`
Invites a new user to the platform.

- **Authentication**: Required
- **Request Parameters**:
    - `name` (string, Required): Name of the user.
    - `phone_number` (string, Required): Full E.164 phone number.
    - `business_id` (int64, Required): ID of the business the user is invited to.
- **Response**:
    - `status` (string): "success".
    - `invite_id` (int64): ID of the created invitation record.
- **Example Request**:
    ```json
    {
      "name": "Alice Smith",
      "phone_number": "+919876543211",
      "business_id": 10
    }
    ```
- **Example Response**:
    ```json
    {
      "status": "success",
      "invite_id": 123
    }
    ```
- **Possible Errors**:
    - `400 Bad Request`: Invalid parameters.
    - `401 Unauthorized`: Missing or invalid ID token.

---

### `POST /accept-invite`
Accepts a business invitation and activates the user.

- **Authentication**: Required
- **Request Parameters**:
    - `invite_id` (int64, Required): The ID of the invitation record.
- **Response**:
    - `status` (string): "success".
- **Example Request**:
    ```json
    {
      "invite_id": 1
    }
    ```
- **Example Response**:
    ```json
    {
      "status": "success"
    }
    ```
- **Possible Errors**:
    - `400 Bad Request`: Invalid or already processed invite.
    - `401 Unauthorized`: Missing or invalid ID token.
    - `500 Internal Server Error`: Database error.

---

## 💼 Business Management

### `POST /create-business`
Creates a new business and provisions a database.

- **Authentication**: Required
- **Request Parameters**:
    - `business_name` (string, Required).
    - `business_type` (string, Required).
- **Response**:
    - `status` (string): "success".
    - `business` (object): Shared `Business` model.
- **Example Request**:
    ```json
    {
      "business_name": "Doe Jewels",
      "business_type": "Retail"
    }
    ```
- **Example Response**:
    ```json
    {
      "status": "success",
      "business": {
        "id": 10,
        "name": "Doe Jewels",
        "business_type": "Retail",
        "db_name": "biz_10_doe_jewels"
      }
    }
    ```
- **Possible Errors**:
    - `400 Bad Request`: Invalid input or user not found.
    - `401 Unauthorized`: Missing or invalid ID token.
    - `500 Internal Server Error`: Failed to create Turso database.

### `GET /get-business-info`
Lists all businesses for the current user.

- **Authentication**: Required
- **Response**:
    - `businesses` (array): List of `Business` objects.
- **Example Response**:
    ```json
    {
      "businesses": [
        {
          "id": 10,
          "name": "Doe Jewels",
          "business_type": "Retail",
          "db_name": "biz_10_doe_jewels"
        }
      ]
    }
    ```
- **Possible Errors**:
    - `401 Unauthorized`: Missing or invalid ID token.
    - `500 Internal Server Error`: Database failure.

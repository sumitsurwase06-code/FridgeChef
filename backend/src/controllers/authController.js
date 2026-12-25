import { getEnv } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as authService from '../services/auth/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';

function getRefreshCookieOptions() {
  const env = getEnv();
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

function setRefreshCookie(res, rawToken) {
  const { REFRESH_COOKIE_NAME } = getEnv();
  res.cookie(REFRESH_COOKIE_NAME, rawToken, getRefreshCookieOptions());
}

export function clearRefreshCookie(res) {
  const { REFRESH_COOKIE_NAME } = getEnv();
  const clearOptions = getRefreshCookieOptions();
  delete clearOptions.maxAge;
  res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
}

export async function register(req, res, next) {
  try {
    const { user, accessToken, expiresIn, refreshToken } =
      await authService.register(req.body);
    setRefreshCookie(res, refreshToken);

    return sendSuccess(
      res,
      { user, accessToken, expiresIn },
      HTTP_STATUS.CREATED
    );
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { user, accessToken, expiresIn, refreshToken } =
      await authService.login(req.body);
    setRefreshCookie(res, refreshToken);

    return sendSuccess(res, { user, accessToken, expiresIn }, HTTP_STATUS.OK);
  } catch (error) {
    return next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const { REFRESH_COOKIE_NAME } = getEnv();
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

    const { user, accessToken, expiresIn, refreshToken } =
      await authService.refresh(rawToken);
    setRefreshCookie(res, refreshToken);

    return sendSuccess(res, { user, accessToken, expiresIn }, HTTP_STATUS.OK);
  } catch (error) {
    clearRefreshCookie(res);
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    const { REFRESH_COOKIE_NAME } = getEnv();
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

    await authService.logout(rawToken);
    clearRefreshCookie(res);

    return res.status(HTTP_STATUS.NO_CONTENT).send();
  } catch (error) {
    clearRefreshCookie(res);
    return next(error);
  }
}

export async function logoutAll(req, res, next) {
  try {
    await authService.logoutAll(req.user.id);
    clearRefreshCookie(res);

    return res.status(HTTP_STATUS.NO_CONTENT).send();
  } catch (error) {
    clearRefreshCookie(res);
    return next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { user, accessToken, expiresIn, refreshToken } =
      await authService.changePassword(req.user.id, req.body);
    setRefreshCookie(res, refreshToken);

    return sendSuccess(
      res,
      {
        user,
        accessToken,
        expiresIn,
        message: 'Password updated and other sessions revoked.',
      },
      HTTP_STATUS.OK
    );
  } catch (error) {
    return next(error);
  }
}

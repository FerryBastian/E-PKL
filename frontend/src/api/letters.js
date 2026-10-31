import { apiList, withQuery } from './client';

export const listLetters = (params) => apiList(withQuery('/letters', params));

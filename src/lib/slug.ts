import { customAlphabet } from "nanoid";

// Short, URL-friendly, unambiguous public ids for forms: /f/k3h9x2mq
export const newSlug = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 8);

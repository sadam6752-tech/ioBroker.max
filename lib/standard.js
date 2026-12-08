'use strict';

/*
 * Helpers of the shared message commands (family `message` of the catalog HELP.md of ioBroker.assistant):
 * message.send, message.ask, message.edit, message.delete, message.getRecipients. They are aliases next to the old
 * commands send, ask, editMessage and deleteMessage, which keep their own answers for old scripts.
 *
 * Answers follow the catalog: success = an object without `error`; failure = `{ error, reason }`
 * (NOT_CONNECTED, NOT_FOUND, AMBIGUOUS, BAD_REQUEST, NOT_SUPPORTED), with `candidates` for NOT_FOUND / AMBIGUOUS.
 */

const path = require('node:path');
const { MAX_MEDIA_SIZE } = require('./media');

/**
 * Failure answer of the catalog
 *
 * @param {string} reason - NOT_CONNECTED, NOT_FOUND, AMBIGUOUS, BAD_REQUEST, NOT_SUPPORTED …
 * @param {string} error - text for a human
 * @param {object} [extra] - e.g. `{ candidates }`
 * @returns {{ error: string, reason: string }} answer
 */
function fail(reason, error, extra = {}) {
    return { error, reason, ...extra };
}

/**
 * Name of an object (`common.name` may be a string or a translated object)
 *
 * @param {unknown} name - common.name
 * @param {string} fallback - name to use when there is none
 * @returns {string} name
 */
function nameOf(name, fallback) {
    if (typeof name === 'string' && name.trim() !== '') {
        return name.trim();
    }
    if (name && typeof name === 'object') {
        const value = name.en || Object.values(name).find(v => typeof v === 'string' && v.trim() !== '');
        if (typeof value === 'string' && value.trim() !== '') {
            return value.trim();
        }
    }
    return fallback;
}

/**
 * Find a recipient by id or name: compared without case, the id and an exact name win over a partial name
 *
 * @param {{ id: string, name: string }[]} recipients - list of getRecipients
 * @param {unknown} query - recipient of the request
 * @returns {{ recipient?: { id: string, name: string }, answer?: object }} the recipient or a failure answer
 */
function findRecipient(recipients, query) {
    const wanted = String(query).trim();
    if (wanted === '') {
        return { answer: fail('BAD_REQUEST', 'recipient is empty') };
    }
    const byId = recipients.find(r => r.id === wanted);
    if (byId) {
        return { recipient: byId };
    }
    const lower = wanted.toLowerCase();
    const exact = recipients.filter(r => r.name.toLowerCase() === lower);
    const partial = exact.length > 0 ? exact : recipients.filter(r => r.name.toLowerCase().includes(lower));
    if (partial.length === 1) {
        return { recipient: partial[0] };
    }
    if (partial.length > 1) {
        return {
            answer: fail('AMBIGUOUS', `"${wanted}" fits several recipients`, {
                candidates: partial.map(r => r.name),
            }),
        };
    }
    // an id the bot has no objects for yet (MAX ids are numbers, group chats negative)
    if (/^-?\d+$/.test(wanted)) {
        return { recipient: { id: wanted, name: wanted } };
    }
    return {
        answer: fail('NOT_FOUND', `No recipient "${wanted}"`, { candidates: recipients.map(r => r.name) }),
    };
}

/** Attachment type of MAX by file extension */
const EXTENSION_TYPES = {
    image: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.heic'],
    video: ['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v'],
    audio: ['.mp3', '.ogg', '.oga', '.opus', '.wav', '.m4a', '.aac', '.flac'],
};

/** File extension by content type, for files that come without a name */
const CONTENT_EXTENSIONS = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'video/mp4': '.mp4',
    'audio/mpeg': '.mp3',
    'audio/ogg': '.ogg',
    'application/pdf': '.pdf',
    'text/plain': '.txt',
};

/**
 * MAX attachment type (image, video, audio, file) of a file
 *
 * @param {string | undefined} contentType - MIME type, if known
 * @param {string} fileName - file name
 * @returns {string} attachment type
 */
function mediaTypeOf(contentType, fileName) {
    const mime = String(contentType || '')
        .toLowerCase()
        .split(';')[0]
        .trim();
    for (const type of ['image', 'video', 'audio']) {
        if (mime.startsWith(`${type}/`)) {
            return type;
        }
    }
    if (mime === '') {
        const ext = path.posix.extname(fileName).toLowerCase();
        for (const [type, list] of Object.entries(EXTENSION_TYPES)) {
            if (list.includes(ext)) {
                return type;
            }
        }
    }
    return 'file';
}

/**
 * File name for a file that came as data
 *
 * @param {string | undefined} name - name given by the caller
 * @param {string | undefined} contentType - MIME type
 * @param {number} index - position in the list
 * @returns {string} file name
 */
function dataFileName(name, contentType, index) {
    if (typeof name === 'string' && name.trim() !== '') {
        return path.posix.basename(name.trim().replace(/\\/g, '/'));
    }
    const mime = String(contentType || '')
        .toLowerCase()
        .split(';')[0]
        .trim();
    return `file${index + 1}${CONTENT_EXTENSIONS[mime] || ''}`;
}

/**
 * Decode base64 and check the size
 *
 * @param {string} data - base64
 * @returns {Buffer} content
 */
function decodeBase64(data) {
    const clean = data.replace(/\s+/g, '');
    if (clean === '' || !/^[A-Za-z0-9+/_-]+=*$/.test(clean)) {
        throw new Error('file data is not base64');
    }
    if ((clean.length * 3) / 4 > MAX_MEDIA_SIZE) {
        throw new Error(`file is too large (limit ${MAX_MEDIA_SIZE} bytes)`);
    }
    return Buffer.from(clean, 'base64');
}

/**
 * Parse one file of message.send (rule 7 of the catalog): a data URL, base64 with contentType
 * (`{data, contentType, fileName?}`, or a base64 string with `contentType` of the request), an `iobfile://` path or
 * an http(s) URL. A path on the host disk is not taken (the old command send takes it).
 *
 * @param {unknown} value - file of the request
 * @param {{ contentType?: unknown, fileName?: unknown }} request - the request, for its contentType / fileName
 * @param {number} index - position in the list
 * @returns {{ kind: 'data', buffer: Buffer, contentType?: string, fileName: string }
 *   | { kind: 'iobfile', id: string, file: string, fileName: string }
 *   | { kind: 'url', url: string }} parsed file
 */
function parseFile(value, request, index) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
        const obj = value;
        if (typeof obj.data !== 'string') {
            throw new Error('file object needs data (base64) and contentType');
        }
        if (/^data:/i.test(obj.data)) {
            return parseFile(obj.data, { fileName: obj.fileName || obj.name }, index);
        }
        const contentType = typeof obj.contentType === 'string' ? obj.contentType : undefined;
        return {
            kind: 'data',
            buffer: decodeBase64(obj.data),
            contentType,
            fileName: dataFileName(obj.fileName || obj.name, contentType, index),
        };
    }
    if (typeof value !== 'string' || value.trim() === '') {
        throw new Error('file must be a data URL, base64 with contentType, iobfile:// or an http(s) URL');
    }
    const source = value.trim();
    const dataUrl = /^data:([^;,]*)((?:;[^;,]*)*),([\s\S]*)$/i.exec(source);
    if (dataUrl) {
        const contentType = dataUrl[1] || undefined;
        if (!/;base64/i.test(dataUrl[2])) {
            const buffer = Buffer.from(decodeURIComponent(dataUrl[3]), 'utf8');
            return { kind: 'data', buffer, contentType, fileName: dataFileName(undefined, contentType, index) };
        }
        return {
            kind: 'data',
            buffer: decodeBase64(dataUrl[3]),
            contentType,
            fileName: dataFileName(request.fileName, contentType, index),
        };
    }
    const iobfile = /^iobfile:\/\/\/?([^/]+)\/(.+)$/i.exec(source);
    if (iobfile) {
        const file = iobfile[2];
        if (file.split('/').includes('..')) {
            throw new Error('iobfile path must not contain ".."');
        }
        return { kind: 'iobfile', id: iobfile[1], file, fileName: path.posix.basename(file) };
    }
    if (/^https?:\/\//i.test(source)) {
        return { kind: 'url', url: source };
    }
    if (typeof request.contentType === 'string' && request.contentType !== '') {
        return {
            kind: 'data',
            buffer: decodeBase64(source),
            contentType: request.contentType,
            fileName: dataFileName(request.fileName, request.contentType, index),
        };
    }
    throw new Error('file must be a data URL, base64 with contentType, iobfile:// or an http(s) URL');
}

/**
 * Files of a message.send request: `file` (one) and `files` (a list), in this order
 *
 * @param {Record<string, unknown>} request - message.send request
 * @returns {ReturnType<typeof parseFile>[]} parsed files
 */
function parseFiles(request) {
    const list = [];
    for (const key of ['file', 'files']) {
        const value = request[key];
        if (value === undefined || value === null || value === '') {
            continue;
        }
        for (const item of Array.isArray(value) ? value : [value]) {
            list.push(parseFile(item, request, list.length));
        }
    }
    return list;
}

/**
 * Low priority sends without sound: `priority: 'low'` or a negative number (as pushover / gotify)
 *
 * @param {unknown} priority - priority of the request
 * @returns {boolean} true when the message goes out silently
 */
function isSilent(priority) {
    if (typeof priority === 'string') {
        const value = priority.trim().toLowerCase();
        return value === 'low' || value === 'lowest' || value === 'silent' || Number(value) < 0;
    }
    return typeof priority === 'number' && priority < 0;
}

module.exports = { fail, nameOf, findRecipient, mediaTypeOf, parseFile, parseFiles, isSilent };

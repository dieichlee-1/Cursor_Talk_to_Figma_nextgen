figma.showUI(__html__, { width: 780, height: 640, title: "Cursor_Talk_to_Figma_nextgen" });
const state = {
    serverPort: 3055
};
const CUSTOM_SKILLS_STORAGE_KEY = "cursorSkillsV1";
/** ~450KB JSON cap for Figma clientStorage safety */
const CUSTOM_SKILLS_JSON_MAX = 450000;
function generateCommandId() {
    return "cmd_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
}
function sendProgressUpdate(message, progress) {
    figma.ui.postMessage({
        type: "progress-update",
        message: message,
        progress: progress
    });
}
const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function customBase64Encode(bytes) {
    let result = "";
    const len = bytes.length;
    for (let i = 0; i < len; i += 3) {
        const b1 = bytes[i];
        const b2 = i + 1 < len ? bytes[i + 1] : 0;
        const b3 = i + 2 < len ? bytes[i + 2] : 0;
        result += BASE64_CHARS[b1 >> 2];
        result += BASE64_CHARS[((b1 & 3) << 4) | (b2 >> 4)];
        result += i + 1 < len ? BASE64_CHARS[((b2 & 15) << 2) | (b3 >> 6)] : "=";
        result += i + 2 < len ? BASE64_CHARS[b3 & 63] : "=";
    }
    return result;
}
async function setCharacters(node, characters) {
    if (node.hasMissingFont) {
        await figma.loadFontAsync({ family: "Inter", style: "Regular" });
        node.fontName = { family: "Inter", style: "Regular" };
        node.characters = characters;
        return;
    }
    const len = node.characters.length;
    if (len === 0) {
        const fontName = node.fontName;
        if (fontName === figma.mixed) {
            await figma.loadFontAsync({ family: "Inter", style: "Regular" });
        }
        else {
            try {
                await figma.loadFontAsync(fontName);
            }
            catch (e) {
                await figma.loadFontAsync({ family: "Inter", style: "Regular" });
                node.fontName = { family: "Inter", style: "Regular" };
            }
        }
        node.characters = characters;
        return;
    }
    const fontName = node.fontName;
    if (fontName !== figma.mixed) {
        try {
            await figma.loadFontAsync(fontName);
        }
        catch (e) {
            await figma.loadFontAsync({ family: "Inter", style: "Regular" });
            node.fontName = { family: "Inter", style: "Regular" };
        }
        node.characters = characters;
        return;
    }
    const uniqueFonts = new Map();
    for (let i = 0; i < len; i++) {
        const font = node.getRangeFontName(i, i + 1);
        if (font !== figma.mixed) {
            const key = font.family + "::" + font.style;
            if (!uniqueFonts.has(key)) {
                uniqueFonts.set(key, font);
            }
        }
    }
    for (const [, font] of uniqueFonts) {
        try {
            await figma.loadFontAsync(font);
        }
        catch (e) {
            await figma.loadFontAsync({ family: "Inter", style: "Regular" });
        }
    }
    node.characters = characters;
}
function traverseNode(node, callback) {
    if ("children" in node) {
        for (const child of node.children) {
            callback(child);
            traverseNode(child, callback);
        }
    }
}
function collectAllNodes(node) {
    const result = [];
    traverseNode(node, (n) => result.push(n));
    return result;
}
function getBasicNodeInfo(node) {
    const info = {
        id: node.id,
        name: node.name,
        type: node.type,
        visible: node.visible
    };
    if ("x" in node)
        info.x = node.x;
    if ("y" in node)
        info.y = node.y;
    if ("width" in node)
        info.width = node.width;
    if ("height" in node)
        info.height = node.height;
    if ("rotation" in node)
        info.rotation = node.rotation;
    if ("opacity" in node)
        info.opacity = node.opacity;
    if ("characters" in node)
        info.characters = node.characters;
    if ("fills" in node) {
        try {
            info.fills = JSON.parse(JSON.stringify(node.fills));
        }
        catch (e) { /* mixed */ }
    }
    if ("strokes" in node) {
        try {
            info.strokes = JSON.parse(JSON.stringify(node.strokes));
        }
        catch (e) { /* mixed */ }
    }
    if ("strokeWeight" in node)
        info.strokeWeight = node.strokeWeight;
    if ("cornerRadius" in node)
        info.cornerRadius = node.cornerRadius;
    if ("layoutMode" in node)
        info.layoutMode = node.layoutMode;
    if ("paddingTop" in node)
        info.paddingTop = node.paddingTop;
    if ("paddingRight" in node)
        info.paddingRight = node.paddingRight;
    if ("paddingBottom" in node)
        info.paddingBottom = node.paddingBottom;
    if ("paddingLeft" in node)
        info.paddingLeft = node.paddingLeft;
    if ("itemSpacing" in node)
        info.itemSpacing = node.itemSpacing;
    if ("primaryAxisAlignItems" in node)
        info.primaryAxisAlignItems = node.primaryAxisAlignItems;
    if ("counterAxisAlignItems" in node)
        info.counterAxisAlignItems = node.counterAxisAlignItems;
    if ("primaryAxisSizingMode" in node)
        info.primaryAxisSizingMode = node.primaryAxisSizingMode;
    if ("counterAxisSizingMode" in node)
        info.counterAxisSizingMode = node.counterAxisSizingMode;
    if ("layoutAlign" in node)
        info.layoutAlign = node.layoutAlign;
    if ("layoutGrow" in node)
        info.layoutGrow = node.layoutGrow;
    if ("children" in node) {
        info.childCount = node.children.length;
        info.children = node.children.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.type
        }));
    }
    return info;
}
async function getDetailedNodeInfo(node) {
    try {
        const restData = await node.exportAsync({ format: "JSON_REST_V1" });
        return restData;
    }
    catch (e) {
        return getBasicNodeInfo(node);
    }
}
function parseColor(params) {
    let r = 0, g = 0, b = 0, a = 1;
    if (params.r !== undefined)
        r = params.r;
    if (params.g !== undefined)
        g = params.g;
    if (params.b !== undefined)
        b = params.b;
    if (params.a !== undefined)
        a = params.a;
    if (params.color) {
        if (params.color.r !== undefined)
            r = params.color.r;
        if (params.color.g !== undefined)
            g = params.color.g;
        if (params.color.b !== undefined)
            b = params.color.b;
        if (params.color.a !== undefined)
            a = params.color.a;
    }
    if (params.hex) {
        const hex = params.hex.replace("#", "");
        r = parseInt(hex.substr(0, 2), 16) / 255;
        g = parseInt(hex.substr(2, 2), 16) / 255;
        b = parseInt(hex.substr(4, 2), 16) / 255;
    }
    return { r: r, g: g, b: b, a: a };
}
figma.ui.onmessage = async (msg) => {
    if (msg.type === "ready") {
        const locale = figma.currentUser ? figma.currentUser.locale || "en" : "en";
        figma.ui.postMessage({ type: "init-locale", locale: locale });
        const savedPort = await figma.clientStorage.getAsync("serverPort");
        if (savedPort) {
            state.serverPort = savedPort;
        }
        return;
    }
    if (msg.type === "update-settings") {
        if (msg.serverPort !== undefined) {
            state.serverPort = msg.serverPort;
            await figma.clientStorage.setAsync("serverPort", msg.serverPort);
        }
        return;
    }
    if (msg.type === "notify") {
        figma.notify(msg.message || "Notification");
        return;
    }
    if (msg.type === "get-custom-skills") {
        const raw = await figma.clientStorage.getAsync(CUSTOM_SKILLS_STORAGE_KEY);
        let skills = [];
        try {
            const parsed = typeof raw === "string" ? JSON.parse(raw || "[]") : [];
            skills = Array.isArray(parsed) ? parsed : [];
        }
        catch (_) {
            skills = [];
        }
        figma.ui.postMessage({ type: "custom-skills-data", skills });
        return;
    }
    if (msg.type === "save-custom-skills") {
        const arr = msg.skills;
        if (!Array.isArray(arr)) {
            figma.ui.postMessage({ type: "custom-skills-saved", ok: false });
            return;
        }
        const sanitized = arr.slice(0, 200).map((s) => ({
            id: String(s.id || "").slice(0, 120),
            name: String(s.name || "Untitled").slice(0, 200),
            description: String(s.description || "").slice(0, 500),
            body: String(s.body || "").slice(0, 100000)
        }));
        const json = JSON.stringify(sanitized);
        if (json.length > CUSTOM_SKILLS_JSON_MAX) {
            figma.notify("Custom skills data is too large to save.");
            figma.ui.postMessage({ type: "custom-skills-saved", ok: false });
            return;
        }
        await figma.clientStorage.setAsync(CUSTOM_SKILLS_STORAGE_KEY, json);
        figma.ui.postMessage({ type: "custom-skills-saved", ok: true });
        return;
    }
    if (msg.type === "close-plugin") {
        figma.closePlugin();
        return;
    }
    if (msg.type === "execute-command") {
        const commandId = msg.id || generateCommandId();
        try {
            const result = await handleCommand(msg.command, msg.params || {});
            figma.ui.postMessage({
                type: "command-result",
                id: commandId,
                result: result
            });
        }
        catch (error) {
            figma.ui.postMessage({
                type: "command-error",
                id: commandId,
                error: error.message || String(error)
            });
        }
        return;
    }
};
figma.on("run", () => {
    figma.ui.postMessage({ type: "auto-connect" });
});
async function handleCommand(command, params) {
    switch (command) {
        // ═══════════════════════════════════════════════════════════════
        //  DOCUMENT & SELECTION
        // ═══════════════════════════════════════════════════════════════
        case "get_document_info": {
            sendProgressUpdate("Getting document info...");
            const doc = figma.root;
            const pages = doc.children.map((p) => ({
                id: p.id,
                name: p.name,
                childCount: p.children.length
            }));
            const currentPage = figma.currentPage;
            return {
                name: doc.name,
                pageCount: pages.length,
                pages: pages,
                currentPage: {
                    id: currentPage.id,
                    name: currentPage.name,
                    childCount: currentPage.children.length
                }
            };
        }
        case "get_selection": {
            sendProgressUpdate("Getting selection...");
            const selection = figma.currentPage.selection;
            if (selection.length === 0) {
                return { count: 0, nodes: [] };
            }
            const nodes = selection.map((node) => ({
                id: node.id,
                name: node.name,
                type: node.type
            }));
            return { count: nodes.length, nodes: nodes };
        }
        case "read_my_design": {
            sendProgressUpdate("Reading design...");
            const selection = figma.currentPage.selection;
            if (selection.length === 0) {
                return { error: "No nodes selected. Please select one or more nodes in Figma." };
            }
            const results = [];
            for (let i = 0; i < selection.length; i++) {
                sendProgressUpdate("Reading node " + (i + 1) + " of " + selection.length + "...", Math.round(((i + 1) / selection.length) * 100));
                const nodeInfo = await getDetailedNodeInfo(selection[i]);
                results.push(nodeInfo);
            }
            return { count: results.length, nodes: results };
        }
        case "get_node_info": {
            const nodeId = params.nodeId || params.node_id || params.id;
            if (!nodeId)
                throw new Error("Missing required parameter: nodeId");
            sendProgressUpdate("Getting node info for " + nodeId + "...");
            const node = await figma.getNodeByIdAsync(nodeId);
            if (!node)
                throw new Error("Node not found: " + nodeId);
            if (node.type === "DOCUMENT" || node.type === "PAGE") {
                return getBasicNodeInfo(node);
            }
            const info = await getDetailedNodeInfo(node);
            return info;
        }
        case "get_nodes_info": {
            const nodeIds = params.nodeIds || params.node_ids || params.ids || [];
            if (!nodeIds || nodeIds.length === 0)
                throw new Error("Missing required parameter: nodeIds");
            sendProgressUpdate("Getting info for " + nodeIds.length + " nodes...");
            const results = [];
            for (let i = 0; i < nodeIds.length; i++) {
                sendProgressUpdate("Processing node " + (i + 1) + " of " + nodeIds.length + "...", Math.round(((i + 1) / nodeIds.length) * 100));
                const node = await figma.getNodeByIdAsync(nodeIds[i]);
                if (!node) {
                    results.push({ id: nodeIds[i], error: "Node not found" });
                    continue;
                }
                if (node.type === "DOCUMENT" || node.type === "PAGE") {
                    results.push(getBasicNodeInfo(node));
                }
                else {
                    const info = await getDetailedNodeInfo(node);
                    results.push(info);
                }
            }
            return { count: results.length, nodes: results };
        }
        // ═══════════════════════════════════════════════════════════════
        //  CREATE ELEMENTS
        // ═══════════════════════════════════════════════════════════════
        case "create_rectangle": {
            sendProgressUpdate("Creating rectangle...");
            const rect = figma.createRectangle();
            rect.name = params.name || "Rectangle";
            rect.resize(params.width !== undefined ? params.width : 100, params.height !== undefined ? params.height : 100);
            rect.x = params.x !== undefined ? params.x : 0;
            rect.y = params.y !== undefined ? params.y : 0;
            if (params.fillColor || params.fill || params.color || params.hex) {
                const c = parseColor(params.fillColor || params.fill || params.color || params);
                rect.fills = [{ type: "SOLID", color: { r: c.r, g: c.g, b: c.b }, opacity: c.a }];
            }
            if (params.cornerRadius !== undefined) {
                rect.cornerRadius = params.cornerRadius;
            }
            figma.currentPage.appendChild(rect);
            return {
                id: rect.id,
                name: rect.name,
                type: rect.type,
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height
            };
        }
        case "create_frame": {
            sendProgressUpdate("Creating frame...");
            const frame = figma.createFrame();
            frame.name = params.name || "Frame";
            frame.resize(params.width !== undefined ? params.width : 375, params.height !== undefined ? params.height : 812);
            frame.x = params.x !== undefined ? params.x : 0;
            frame.y = params.y !== undefined ? params.y : 0;
            if (params.fillColor || params.fill) {
                const c = parseColor(params.fillColor || params.fill || params);
                frame.fills = [{ type: "SOLID", color: { r: c.r, g: c.g, b: c.b }, opacity: c.a }];
            }
            if (params.layoutMode) {
                frame.layoutMode = params.layoutMode;
            }
            figma.currentPage.appendChild(frame);
            return {
                id: frame.id,
                name: frame.name,
                type: frame.type,
                x: frame.x,
                y: frame.y,
                width: frame.width,
                height: frame.height
            };
        }
        case "create_text": {
            sendProgressUpdate("Creating text node...");
            const text = figma.createText();
            const fontFamily = params.fontFamily || params.font_family || "Inter";
            const fontStyle = params.fontStyle || params.font_style || "Regular";
            const fontWeight = params.fontWeight || params.font_weight;
            let style = fontStyle;
            if (fontWeight) {
                const weightMap = {
                    100: "Thin", 200: "Extra Light", 300: "Light",
                    400: "Regular", 500: "Medium", 600: "Semi Bold",
                    700: "Bold", 800: "Extra Bold", 900: "Black"
                };
                style = weightMap[fontWeight] || fontStyle;
            }
            try {
                await figma.loadFontAsync({ family: fontFamily, style: style });
                text.fontName = { family: fontFamily, style: style };
            }
            catch (e) {
                await figma.loadFontAsync({ family: "Inter", style: "Regular" });
                text.fontName = { family: "Inter", style: "Regular" };
            }
            text.characters = params.content || params.text || params.characters || "Text";
            text.name = params.name || text.characters;
            text.x = params.x !== undefined ? params.x : 0;
            text.y = params.y !== undefined ? params.y : 0;
            if (params.fontSize || params.font_size) {
                text.fontSize = params.fontSize || params.font_size;
            }
            if (params.color || params.fillColor || params.hex) {
                const c = parseColor(params.color || params.fillColor || params);
                text.fills = [{ type: "SOLID", color: { r: c.r, g: c.g, b: c.b }, opacity: c.a }];
            }
            if (params.letterSpacing !== undefined) {
                text.letterSpacing = { value: params.letterSpacing, unit: "PIXELS" };
            }
            if (params.lineHeight !== undefined) {
                text.lineHeight = { value: params.lineHeight, unit: "PIXELS" };
            }
            if (params.textAlignHorizontal) {
                text.textAlignHorizontal = params.textAlignHorizontal;
            }
            if (params.textAlignVertical) {
                text.textAlignVertical = params.textAlignVertical;
            }
            figma.currentPage.appendChild(text);
            return {
                id: text.id,
                name: text.name,
                type: text.type,
                x: text.x,
                y: text.y,
                width: text.width,
                height: text.height,
                characters: text.characters
            };
        }
        // ═══════════════════════════════════════════════════════════════
        //  STYLING
        // ═══════════════════════════════════════════════════════════════
        case "set_fill_color": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting fill color...");
            const c = parseColor(params);
            if (!("fills" in node))
                throw new Error("Node does not support fills");
            node.fills = [{ type: "SOLID", color: { r: c.r, g: c.g, b: c.b }, opacity: c.a }];
            return {
                id: node.id,
                name: node.name,
                fills: node.fills
            };
        }
        case "set_stroke_color": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting stroke color...");
            const c = parseColor(params);
            if (!("strokes" in node))
                throw new Error("Node does not support strokes");
            node.strokes = [{ type: "SOLID", color: { r: c.r, g: c.g, b: c.b }, opacity: c.a }];
            if (params.strokeWeight !== undefined) {
                node.strokeWeight = params.strokeWeight;
            }
            if (params.strokeAlign) {
                node.strokeAlign = params.strokeAlign;
            }
            return {
                id: node.id,
                name: node.name,
                strokes: node.strokes,
                strokeWeight: node.strokeWeight
            };
        }
        case "set_corner_radius": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting corner radius...");
            if (!("cornerRadius" in node))
                throw new Error("Node does not support corner radius");
            if (params.topLeft !== undefined || params.topRight !== undefined || params.bottomRight !== undefined || params.bottomLeft !== undefined) {
                node.topLeftRadius = params.topLeft !== undefined ? params.topLeft : 0;
                node.topRightRadius = params.topRight !== undefined ? params.topRight : 0;
                node.bottomRightRadius = params.bottomRight !== undefined ? params.bottomRight : 0;
                node.bottomLeftRadius = params.bottomLeft !== undefined ? params.bottomLeft : 0;
            }
            else {
                const radius = params.cornerRadius !== undefined ? params.cornerRadius : params.radius !== undefined ? params.radius : 0;
                node.cornerRadius = radius;
            }
            return {
                id: node.id,
                name: node.name,
                cornerRadius: node.cornerRadius
            };
        }
        // ═══════════════════════════════════════════════════════════════
        //  MOVE, RESIZE, DELETE, CLONE
        // ═══════════════════════════════════════════════════════════════
        case "move_node": {
            const nodeId = params.nodeId || params.node_id || params.id;
            if (!nodeId)
                throw new Error("Missing required parameter: nodeId");
            sendProgressUpdate("Moving node...");
            const node = await figma.getNodeByIdAsync(nodeId);
            if (!node)
                throw new Error("Node not found: " + nodeId);
            const sceneNode = node;
            if (params.x !== undefined)
                sceneNode.x = params.x;
            if (params.y !== undefined)
                sceneNode.y = params.y;
            return {
                id: sceneNode.id,
                name: sceneNode.name,
                x: sceneNode.x,
                y: sceneNode.y
            };
        }
        case "resize_node": {
            const nodeId = params.nodeId || params.node_id || params.id;
            if (!nodeId)
                throw new Error("Missing required parameter: nodeId");
            sendProgressUpdate("Resizing node...");
            const node = await figma.getNodeByIdAsync(nodeId);
            if (!node)
                throw new Error("Node not found: " + nodeId);
            const sceneNode = node;
            if (!("resize" in sceneNode))
                throw new Error("Node does not support resizing");
            const width = params.width !== undefined ? params.width : sceneNode.width;
            const height = params.height !== undefined ? params.height : sceneNode.height;
            sceneNode.resize(width, height);
            return {
                id: sceneNode.id,
                name: sceneNode.name,
                width: sceneNode.width,
                height: sceneNode.height
            };
        }
        case "delete_node": {
            const nodeId = params.nodeId || params.node_id || params.id;
            if (!nodeId)
                throw new Error("Missing required parameter: nodeId");
            sendProgressUpdate("Deleting node...");
            const node = await figma.getNodeByIdAsync(nodeId);
            if (!node)
                throw new Error("Node not found: " + nodeId);
            const name = node.name;
            const type = node.type;
            node.remove();
            return {
                deleted: true,
                id: nodeId,
                name: name,
                type: type
            };
        }
        case "delete_multiple_nodes": {
            const nodeIds = params.nodeIds || params.node_ids || params.ids || [];
            if (!nodeIds || nodeIds.length === 0)
                throw new Error("Missing required parameter: nodeIds");
            sendProgressUpdate("Deleting " + nodeIds.length + " nodes...");
            const results = [];
            for (let i = 0; i < nodeIds.length; i++) {
                sendProgressUpdate("Deleting node " + (i + 1) + " of " + nodeIds.length + "...", Math.round(((i + 1) / nodeIds.length) * 100));
                const node = await figma.getNodeByIdAsync(nodeIds[i]);
                if (!node) {
                    results.push({ id: nodeIds[i], deleted: false, error: "Node not found" });
                    continue;
                }
                const name = node.name;
                const type = node.type;
                node.remove();
                results.push({ id: nodeIds[i], deleted: true, name: name, type: type });
            }
            return { count: results.length, results: results };
        }
        case "clone_node": {
            const nodeId = params.nodeId || params.node_id || params.id;
            if (!nodeId)
                throw new Error("Missing required parameter: nodeId");
            sendProgressUpdate("Cloning node...");
            const node = await figma.getNodeByIdAsync(nodeId);
            if (!node)
                throw new Error("Node not found: " + nodeId);
            const sceneNode = node;
            const clone = sceneNode.clone();
            const offsetX = params.x !== undefined ? params.x : params.offsetX !== undefined ? params.offsetX : 40;
            const offsetY = params.y !== undefined ? params.y : params.offsetY !== undefined ? params.offsetY : 40;
            if ("x" in clone)
                clone.x = sceneNode.x + offsetX;
            if ("y" in clone)
                clone.y = sceneNode.y + offsetY;
            return {
                id: clone.id,
                name: clone.name,
                type: clone.type,
                x: clone.x,
                y: clone.y
            };
        }
        // ═══════════════════════════════════════════════════════════════
        //  TEXT
        // ═══════════════════════════════════════════════════════════════
        case "set_text_content": {
            const nodeId = params.nodeId || params.node_id || params.id;
            if (!nodeId)
                throw new Error("Missing required parameter: nodeId");
            const text = params.text || params.content || params.characters;
            if (text === undefined || text === null)
                throw new Error("Missing required parameter: text");
            sendProgressUpdate("Setting text content...");
            const node = await figma.getNodeByIdAsync(nodeId);
            if (!node)
                throw new Error("Node not found: " + nodeId);
            if (node.type !== "TEXT")
                throw new Error("Node is not a text node (type: " + node.type + ")");
            await setCharacters(node, String(text));
            return {
                id: node.id,
                name: node.name,
                characters: node.characters
            };
        }
        case "scan_text_nodes": {
            sendProgressUpdate("Scanning text nodes...");
            const selection = figma.currentPage.selection;
            let nodesToScan = [];
            if (params.nodeId || params.node_id) {
                const node = await figma.getNodeByIdAsync(params.nodeId || params.node_id);
                if (!node)
                    throw new Error("Node not found");
                nodesToScan = [node];
            }
            else if (selection.length > 0) {
                nodesToScan = [...selection];
            }
            else {
                nodesToScan = [...figma.currentPage.children];
            }
            const textNodes = [];
            const chunkSize = params.chunkSize || params.chunk_size || 100;
            const chunkIndex = params.chunkIndex || params.chunk_index || 0;
            function scanForText(node) {
                if (node.type === "TEXT") {
                    const textNode = node;
                    textNodes.push({
                        id: textNode.id,
                        name: textNode.name,
                        characters: textNode.characters,
                        x: textNode.x,
                        y: textNode.y,
                        width: textNode.width,
                        height: textNode.height,
                        fontSize: textNode.fontSize,
                        fontName: textNode.fontName
                    });
                }
                if ("children" in node) {
                    for (const child of node.children) {
                        scanForText(child);
                    }
                }
            }
            for (const node of nodesToScan) {
                scanForText(node);
            }
            const totalCount = textNodes.length;
            const startIdx = chunkIndex * chunkSize;
            const chunk = textNodes.slice(startIdx, startIdx + chunkSize);
            const hasMore = startIdx + chunkSize < totalCount;
            sendProgressUpdate("Found " + totalCount + " text nodes");
            return {
                totalCount: totalCount,
                chunkIndex: chunkIndex,
                chunkSize: chunkSize,
                hasMore: hasMore,
                nodes: chunk
            };
        }
        case "set_multiple_text_contents": {
            const entries = params.entries || params.texts || params.items || [];
            if (!entries || entries.length === 0)
                throw new Error("Missing required parameter: entries (array of {nodeId, text})");
            sendProgressUpdate("Updating " + entries.length + " text nodes...");
            const results = [];
            for (let i = 0; i < entries.length; i++) {
                sendProgressUpdate("Updating text " + (i + 1) + " of " + entries.length + "...", Math.round(((i + 1) / entries.length) * 100));
                const entry = entries[i];
                const nodeId = entry.nodeId || entry.node_id || entry.id;
                const text = entry.text || entry.content || entry.characters;
                if (!nodeId || text === undefined) {
                    results.push({ nodeId: nodeId, success: false, error: "Missing nodeId or text" });
                    continue;
                }
                try {
                    const node = await figma.getNodeByIdAsync(nodeId);
                    if (!node) {
                        results.push({ nodeId: nodeId, success: false, error: "Node not found" });
                        continue;
                    }
                    if (node.type !== "TEXT") {
                        results.push({ nodeId: nodeId, success: false, error: "Not a text node" });
                        continue;
                    }
                    await setCharacters(node, String(text));
                    results.push({ nodeId: nodeId, success: true, characters: node.characters });
                }
                catch (e) {
                    results.push({ nodeId: nodeId, success: false, error: e.message });
                }
            }
            return { count: results.length, results: results };
        }
        // ═══════════════════════════════════════════════════════════════
        //  COMPONENTS & STYLES
        // ═══════════════════════════════════════════════════════════════
        case "get_styles": {
            sendProgressUpdate("Getting local styles...");
            const paintStyles = await figma.getLocalPaintStylesAsync();
            const textStyles = await figma.getLocalTextStylesAsync();
            const effectStyles = await figma.getLocalEffectStylesAsync();
            const gridStyles = await figma.getLocalGridStylesAsync();
            return {
                paintStyles: paintStyles.map((s) => ({
                    id: s.id,
                    name: s.name,
                    type: "PAINT",
                    paints: s.paints
                })),
                textStyles: textStyles.map((s) => ({
                    id: s.id,
                    name: s.name,
                    type: "TEXT",
                    fontSize: s.fontSize,
                    fontName: s.fontName,
                    letterSpacing: s.letterSpacing,
                    lineHeight: s.lineHeight,
                    textDecoration: s.textDecoration,
                    textCase: s.textCase
                })),
                effectStyles: effectStyles.map((s) => ({
                    id: s.id,
                    name: s.name,
                    type: "EFFECT",
                    effects: s.effects
                })),
                gridStyles: gridStyles.map((s) => ({
                    id: s.id,
                    name: s.name,
                    type: "GRID",
                    layoutGrids: s.layoutGrids
                }))
            };
        }
        case "get_local_components": {
            sendProgressUpdate("Getting local components...");
            const components = [];
            function findComponents(node) {
                if (node.type === "COMPONENT") {
                    const comp = node;
                    components.push({
                        id: comp.id,
                        name: comp.name,
                        description: comp.description,
                        key: comp.key,
                        width: comp.width,
                        height: comp.height
                    });
                }
                if (node.type === "COMPONENT_SET") {
                    const compSet = node;
                    components.push({
                        id: compSet.id,
                        name: compSet.name,
                        description: compSet.description,
                        key: compSet.key,
                        type: "COMPONENT_SET",
                        width: compSet.width,
                        height: compSet.height,
                        variantCount: compSet.children.length
                    });
                }
                if ("children" in node) {
                    for (const child of node.children) {
                        findComponents(child);
                    }
                }
            }
            findComponents(figma.currentPage);
            sendProgressUpdate("Found " + components.length + " components");
            return { count: components.length, components: components };
        }
        case "create_component_instance": {
            const componentName = params.componentName || params.component_name || params.name;
            const componentId = params.componentId || params.component_id;
            const componentKey = params.componentKey || params.component_key || params.key;
            sendProgressUpdate("Creating component instance...");
            let component = null;
            if (componentId) {
                const node = await figma.getNodeByIdAsync(componentId);
                if (node && node.type === "COMPONENT") {
                    component = node;
                }
            }
            if (!component && componentKey) {
                try {
                    const imported = await figma.importComponentByKeyAsync(componentKey);
                    component = imported;
                }
                catch (e) {
                    // key import failed, try by name
                }
            }
            if (!component && componentName) {
                function findByName(node) {
                    if (node.type === "COMPONENT" && node.name === componentName) {
                        return node;
                    }
                    if ("children" in node) {
                        for (const child of node.children) {
                            const found = findByName(child);
                            if (found)
                                return found;
                        }
                    }
                    return null;
                }
                component = findByName(figma.currentPage);
                if (!component) {
                    for (const page of figma.root.children) {
                        component = findByName(page);
                        if (component)
                            break;
                    }
                }
            }
            if (!component) {
                throw new Error("Component not found. Provide componentName, componentId, or componentKey.");
            }
            const instance = component.createInstance();
            instance.x = params.x !== undefined ? params.x : 0;
            instance.y = params.y !== undefined ? params.y : 0;
            figma.currentPage.appendChild(instance);
            return {
                id: instance.id,
                name: instance.name,
                type: instance.type,
                componentId: component.id,
                componentName: component.name,
                x: instance.x,
                y: instance.y,
                width: instance.width,
                height: instance.height
            };
        }
        // ═══════════════════════════════════════════════════════════════
        //  EXPORT
        // ═══════════════════════════════════════════════════════════════
        case "export_node_as_image": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            const format = (params.format || "PNG").toUpperCase();
            const scale = params.scale !== undefined ? params.scale : 2;
            sendProgressUpdate("Exporting node as " + format + "...");
            if (format === "SVG") {
                const svgString = await node.exportAsync({ format: "SVG_STRING" });
                return {
                    id: node.id,
                    name: node.name,
                    format: "SVG",
                    data: svgString
                };
            }
            if (format === "PDF") {
                const bytes = await node.exportAsync({ format: "PDF" });
                const base64 = customBase64Encode(bytes);
                return {
                    id: node.id,
                    name: node.name,
                    format: "PDF",
                    data: base64
                };
            }
            const exportFormat = format === "JPG" ? "JPG" : "PNG";
            const bytes = await node.exportAsync({
                format: exportFormat,
                constraint: { type: "SCALE", value: scale }
            });
            const base64 = customBase64Encode(bytes);
            return {
                id: node.id,
                name: node.name,
                format: exportFormat,
                scale: scale,
                data: base64
            };
        }
        // ═══════════════════════════════════════════════════════════════
        //  ANNOTATIONS
        // ═══════════════════════════════════════════════════════════════
        case "get_annotations": {
            sendProgressUpdate("Getting annotations...");
            const annotations = [];
            function scanAnnotations(node) {
                if ("annotations" in node) {
                    const nodeAnnotations = node.annotations;
                    if (nodeAnnotations && nodeAnnotations.length > 0) {
                        for (const ann of nodeAnnotations) {
                            annotations.push({
                                nodeId: node.id,
                                nodeName: node.name,
                                nodeType: node.type,
                                label: ann.label || ann.labelMarkdown || "",
                                properties: ann.properties || []
                            });
                        }
                    }
                }
                if ("children" in node) {
                    for (const child of node.children) {
                        scanAnnotations(child);
                    }
                }
            }
            const selection = figma.currentPage.selection;
            if (selection.length > 0) {
                for (const node of selection) {
                    scanAnnotations(node);
                }
            }
            else {
                scanAnnotations(figma.currentPage);
            }
            sendProgressUpdate("Found " + annotations.length + " annotations");
            return { count: annotations.length, annotations: annotations };
        }
        case "set_annotation": {
            const nodeId = params.nodeId || params.node_id || params.id;
            const label = params.label || params.text || params.content;
            if (!label)
                throw new Error("Missing required parameter: label");
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting annotation...");
            if (!("annotations" in node)) {
                throw new Error("Node does not support annotations");
            }
            const existingAnnotations = [...(node.annotations || [])];
            const annotation = { label: label };
            if (params.properties) {
                annotation.properties = params.properties;
            }
            existingAnnotations.push(annotation);
            node.annotations = existingAnnotations;
            return {
                id: node.id,
                name: node.name,
                annotationCount: node.annotations.length,
                label: label
            };
        }
        case "set_multiple_annotations": {
            const entries = params.entries || params.annotations || params.items || [];
            if (!entries || entries.length === 0)
                throw new Error("Missing required parameter: entries (array of {nodeId, label})");
            sendProgressUpdate("Setting " + entries.length + " annotations...");
            const results = [];
            for (let i = 0; i < entries.length; i++) {
                sendProgressUpdate("Setting annotation " + (i + 1) + " of " + entries.length + "...", Math.round(((i + 1) / entries.length) * 100));
                const entry = entries[i];
                const entryNodeId = entry.nodeId || entry.node_id || entry.id;
                const entryLabel = entry.label || entry.text;
                if (!entryNodeId || !entryLabel) {
                    results.push({ nodeId: entryNodeId, success: false, error: "Missing nodeId or label" });
                    continue;
                }
                try {
                    const node = await figma.getNodeByIdAsync(entryNodeId);
                    if (!node) {
                        results.push({ nodeId: entryNodeId, success: false, error: "Node not found" });
                        continue;
                    }
                    if (!("annotations" in node)) {
                        results.push({ nodeId: entryNodeId, success: false, error: "Node does not support annotations" });
                        continue;
                    }
                    const existing = [...(node.annotations || [])];
                    const ann = { label: entryLabel };
                    if (entry.properties)
                        ann.properties = entry.properties;
                    existing.push(ann);
                    node.annotations = existing;
                    results.push({ nodeId: entryNodeId, success: true, label: entryLabel });
                }
                catch (e) {
                    results.push({ nodeId: entryNodeId, success: false, error: e.message });
                }
            }
            return { count: results.length, results: results };
        }
        case "scan_nodes_by_types": {
            const types = params.types || params.nodeTypes || params.node_types || [];
            if (!types || types.length === 0)
                throw new Error("Missing required parameter: types");
            sendProgressUpdate("Scanning for node types: " + types.join(", ") + "...");
            const selection = figma.currentPage.selection;
            let rootNodes = [];
            if (params.nodeId || params.node_id) {
                const node = await figma.getNodeByIdAsync(params.nodeId || params.node_id);
                if (!node)
                    throw new Error("Node not found");
                rootNodes = [node];
            }
            else if (selection.length > 0) {
                rootNodes = [...selection];
            }
            else {
                rootNodes = [...figma.currentPage.children];
            }
            const matchingNodes = [];
            const typeSet = new Set(types.map((t) => t.toUpperCase()));
            function scanByType(node) {
                if (typeSet.has(node.type)) {
                    const info = {
                        id: node.id,
                        name: node.name,
                        type: node.type
                    };
                    if ("x" in node)
                        info.x = node.x;
                    if ("y" in node)
                        info.y = node.y;
                    if ("width" in node)
                        info.width = node.width;
                    if ("height" in node)
                        info.height = node.height;
                    if ("characters" in node)
                        info.characters = node.characters;
                    matchingNodes.push(info);
                }
                if ("children" in node) {
                    for (const child of node.children) {
                        scanByType(child);
                    }
                }
            }
            for (const root of rootNodes) {
                if (typeSet.has(root.type)) {
                    const info = { id: root.id, name: root.name, type: root.type };
                    if ("x" in root)
                        info.x = root.x;
                    if ("y" in root)
                        info.y = root.y;
                    if ("width" in root)
                        info.width = root.width;
                    if ("height" in root)
                        info.height = root.height;
                    matchingNodes.push(info);
                }
                scanByType(root);
            }
            sendProgressUpdate("Found " + matchingNodes.length + " matching nodes");
            return { count: matchingNodes.length, types: types, nodes: matchingNodes };
        }
        // ═══════════════════════════════════════════════════════════════
        //  INSTANCE OVERRIDES
        // ═══════════════════════════════════════════════════════════════
        case "get_instance_overrides": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Getting instance overrides...");
            if (node.type !== "INSTANCE") {
                throw new Error("Node is not an instance (type: " + node.type + ")");
            }
            const instance = node;
            const overrides = [];
            const mainComponent = await instance.getMainComponentAsync();
            if (!mainComponent) {
                throw new Error("Could not find main component for this instance");
            }
            function compareNodes(instanceNode, mainNode, path) {
                const diffs = {};
                let hasDiff = false;
                if ("fills" in instanceNode && "fills" in mainNode) {
                    try {
                        const iFills = JSON.stringify(instanceNode.fills);
                        const mFills = JSON.stringify(mainNode.fills);
                        if (iFills !== mFills) {
                            diffs.fills = instanceNode.fills;
                            hasDiff = true;
                        }
                    }
                    catch (e) { /* mixed fills */ }
                }
                if ("characters" in instanceNode && "characters" in mainNode) {
                    if (instanceNode.characters !== mainNode.characters) {
                        diffs.characters = instanceNode.characters;
                        hasDiff = true;
                    }
                }
                if ("opacity" in instanceNode && "opacity" in mainNode) {
                    if (instanceNode.opacity !== mainNode.opacity) {
                        diffs.opacity = instanceNode.opacity;
                        hasDiff = true;
                    }
                }
                if ("visible" in instanceNode && "visible" in mainNode) {
                    if (instanceNode.visible !== mainNode.visible) {
                        diffs.visible = instanceNode.visible;
                        hasDiff = true;
                    }
                }
                if (hasDiff) {
                    overrides.push({
                        nodeId: instanceNode.id,
                        nodeName: instanceNode.name,
                        path: path,
                        overrides: diffs
                    });
                }
                if ("children" in instanceNode && "children" in mainNode) {
                    const iChildren = instanceNode.children;
                    const mChildren = mainNode.children;
                    const minLen = Math.min(iChildren.length, mChildren.length);
                    for (let i = 0; i < minLen; i++) {
                        compareNodes(iChildren[i], mChildren[i], path + "/" + iChildren[i].name);
                    }
                }
            }
            compareNodes(instance, mainComponent, instance.name);
            return {
                instanceId: instance.id,
                instanceName: instance.name,
                mainComponentId: mainComponent.id,
                mainComponentName: mainComponent.name,
                overrideCount: overrides.length,
                overrides: overrides
            };
        }
        case "set_instance_overrides": {
            const sourceId = params.sourceId || params.source_id;
            const targetIds = params.targetIds || params.target_ids || params.targets || [];
            if (!sourceId)
                throw new Error("Missing required parameter: sourceId");
            if (!targetIds || targetIds.length === 0)
                throw new Error("Missing required parameter: targetIds");
            sendProgressUpdate("Applying instance overrides...");
            const sourceNode = await figma.getNodeByIdAsync(sourceId);
            if (!sourceNode)
                throw new Error("Source node not found: " + sourceId);
            if (sourceNode.type !== "INSTANCE")
                throw new Error("Source is not an instance");
            const source = sourceNode;
            const results = [];
            for (let i = 0; i < targetIds.length; i++) {
                sendProgressUpdate("Applying overrides to target " + (i + 1) + " of " + targetIds.length + "...", Math.round(((i + 1) / targetIds.length) * 100));
                try {
                    const targetNode = await figma.getNodeByIdAsync(targetIds[i]);
                    if (!targetNode) {
                        results.push({ targetId: targetIds[i], success: false, error: "Target not found" });
                        continue;
                    }
                    if (targetNode.type !== "INSTANCE") {
                        results.push({ targetId: targetIds[i], success: false, error: "Target is not an instance" });
                        continue;
                    }
                    const target = targetNode;
                    function applyOverrides(srcNode, tgtNode) {
                        if ("fills" in srcNode && "fills" in tgtNode) {
                            try {
                                tgtNode.fills = JSON.parse(JSON.stringify(srcNode.fills));
                            }
                            catch (e) { /* mixed */ }
                        }
                        if ("strokes" in srcNode && "strokes" in tgtNode) {
                            try {
                                tgtNode.strokes = JSON.parse(JSON.stringify(srcNode.strokes));
                            }
                            catch (e) { /* mixed */ }
                        }
                        if ("opacity" in srcNode && "opacity" in tgtNode) {
                            tgtNode.opacity = srcNode.opacity;
                        }
                        if (srcNode.visible !== tgtNode.visible) {
                            tgtNode.visible = srcNode.visible;
                        }
                        if ("children" in srcNode && "children" in tgtNode) {
                            const sChildren = srcNode.children;
                            const tChildren = tgtNode.children;
                            const minLen = Math.min(sChildren.length, tChildren.length);
                            for (let j = 0; j < minLen; j++) {
                                applyOverrides(sChildren[j], tChildren[j]);
                            }
                        }
                    }
                    applyOverrides(source, target);
                    results.push({ targetId: targetIds[i], success: true });
                }
                catch (e) {
                    results.push({ targetId: targetIds[i], success: false, error: e.message });
                }
            }
            return { sourceId: sourceId, count: results.length, results: results };
        }
        // ═══════════════════════════════════════════════════════════════
        //  AUTO LAYOUT
        // ═══════════════════════════════════════════════════════════════
        case "set_layout_mode": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting layout mode...");
            if (!("layoutMode" in node))
                throw new Error("Node does not support layout mode");
            const mode = params.mode || params.layoutMode || "HORIZONTAL";
            node.layoutMode = mode.toUpperCase();
            if (params.wrap !== undefined) {
                const wrap = typeof params.wrap === "string" ? params.wrap.toUpperCase() : params.wrap;
                if (wrap === "WRAP" || wrap === true) {
                    node.layoutWrap = "WRAP";
                }
                else if (wrap === "NO_WRAP" || wrap === false) {
                    node.layoutWrap = "NO_WRAP";
                }
                else {
                    node.layoutWrap = wrap;
                }
            }
            return {
                id: node.id,
                name: node.name,
                layoutMode: node.layoutMode,
                layoutWrap: node.layoutWrap
            };
        }
        case "set_padding": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting padding...");
            if (!("paddingTop" in node))
                throw new Error("Node does not support padding (not an auto-layout frame)");
            if (params.padding !== undefined) {
                node.paddingTop = params.padding;
                node.paddingRight = params.padding;
                node.paddingBottom = params.padding;
                node.paddingLeft = params.padding;
            }
            if (params.top !== undefined || params.paddingTop !== undefined) {
                node.paddingTop = params.top !== undefined ? params.top : params.paddingTop;
            }
            if (params.right !== undefined || params.paddingRight !== undefined) {
                node.paddingRight = params.right !== undefined ? params.right : params.paddingRight;
            }
            if (params.bottom !== undefined || params.paddingBottom !== undefined) {
                node.paddingBottom = params.bottom !== undefined ? params.bottom : params.paddingBottom;
            }
            if (params.left !== undefined || params.paddingLeft !== undefined) {
                node.paddingLeft = params.left !== undefined ? params.left : params.paddingLeft;
            }
            return {
                id: node.id,
                name: node.name,
                paddingTop: node.paddingTop,
                paddingRight: node.paddingRight,
                paddingBottom: node.paddingBottom,
                paddingLeft: node.paddingLeft
            };
        }
        case "set_axis_align": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting axis alignment...");
            if (!("primaryAxisAlignItems" in node))
                throw new Error("Node does not support axis alignment (not an auto-layout frame)");
            if (params.primaryAxis || params.primaryAxisAlignItems || params.primary) {
                const val = (params.primaryAxis || params.primaryAxisAlignItems || params.primary).toUpperCase();
                node.primaryAxisAlignItems = val;
            }
            if (params.counterAxis || params.counterAxisAlignItems || params.counter) {
                const val = (params.counterAxis || params.counterAxisAlignItems || params.counter).toUpperCase();
                node.counterAxisAlignItems = val;
            }
            return {
                id: node.id,
                name: node.name,
                primaryAxisAlignItems: node.primaryAxisAlignItems,
                counterAxisAlignItems: node.counterAxisAlignItems
            };
        }
        case "set_layout_sizing": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting layout sizing...");
            if (!("primaryAxisSizingMode" in node))
                throw new Error("Node does not support layout sizing (not an auto-layout frame)");
            if (params.horizontal || params.horizontalSizing || params.primaryAxisSizingMode) {
                const val = (params.horizontal || params.horizontalSizing || params.primaryAxisSizingMode).toUpperCase();
                if (node.layoutMode === "HORIZONTAL") {
                    node.primaryAxisSizingMode = val === "HUG" ? "AUTO" : "FIXED";
                }
                else {
                    node.counterAxisSizingMode = val === "HUG" ? "AUTO" : "FIXED";
                }
            }
            if (params.vertical || params.verticalSizing || params.counterAxisSizingMode) {
                const val = (params.vertical || params.verticalSizing || params.counterAxisSizingMode).toUpperCase();
                if (node.layoutMode === "VERTICAL") {
                    node.primaryAxisSizingMode = val === "HUG" ? "AUTO" : "FIXED";
                }
                else {
                    node.counterAxisSizingMode = val === "HUG" ? "AUTO" : "FIXED";
                }
            }
            return {
                id: node.id,
                name: node.name,
                primaryAxisSizingMode: node.primaryAxisSizingMode,
                counterAxisSizingMode: node.counterAxisSizingMode
            };
        }
        case "set_item_spacing": {
            const nodeId = params.nodeId || params.node_id || params.id;
            let node = null;
            if (nodeId) {
                const n = await figma.getNodeByIdAsync(nodeId);
                if (!n)
                    throw new Error("Node not found: " + nodeId);
                node = n;
            }
            else {
                const sel = figma.currentPage.selection;
                if (sel.length === 0)
                    throw new Error("No node selected and no nodeId provided");
                node = sel[0];
            }
            sendProgressUpdate("Setting item spacing...");
            if (!("itemSpacing" in node))
                throw new Error("Node does not support item spacing (not an auto-layout frame)");
            const spacing = params.spacing !== undefined ? params.spacing : params.itemSpacing !== undefined ? params.itemSpacing : params.gap;
            if (spacing === undefined)
                throw new Error("Missing required parameter: spacing (or itemSpacing or gap)");
            node.itemSpacing = spacing;
            if (params.counterAxisSpacing !== undefined) {
                node.counterAxisSpacing = params.counterAxisSpacing;
            }
            return {
                id: node.id,
                name: node.name,
                itemSpacing: node.itemSpacing
            };
        }
        // ═══════════════════════════════════════════════════════════════
        //  PROTOTYPING & REACTIONS
        // ═══════════════════════════════════════════════════════════════
        case "get_reactions": {
            sendProgressUpdate("Getting reactions...");
            let targetNodeIds = [];
            if (params && params.nodeIds && Array.isArray(params.nodeIds)) {
                targetNodeIds = params.nodeIds;
            }
            else {
                targetNodeIds = figma.currentPage.selection.map(n => n.id);
            }
            if (targetNodeIds.length === 0) {
                throw new Error("No nodes specified. Provide nodeIds or select nodes.");
            }
            const allReactions = [];
            for (const nodeId of targetNodeIds) {
                const node = await figma.getNodeByIdAsync(nodeId);
                if (!node)
                    continue;
                if ("reactions" in node) {
                    const reactions = node.reactions;
                    if (reactions && reactions.length > 0) {
                        allReactions.push({
                            nodeId: node.id,
                            nodeName: node.name,
                            nodeType: node.type,
                            reactions: reactions.map((r) => {
                                const reaction = {};
                                if (r.trigger) {
                                    reaction.trigger = {
                                        type: r.trigger.type
                                    };
                                    if (r.trigger.delay !== undefined)
                                        reaction.trigger.delay = r.trigger.delay;
                                }
                                if (r.actions) {
                                    reaction.actions = r.actions.map((a) => {
                                        const action = { type: a.type };
                                        if (a.destinationId)
                                            action.destinationId = a.destinationId;
                                        if (a.navigation)
                                            action.navigation = a.navigation;
                                        if (a.transition) {
                                            action.transition = {
                                                type: a.transition.type,
                                                duration: a.transition.duration
                                            };
                                            if (a.transition.easing)
                                                action.transition.easing = a.transition.easing;
                                        }
                                        return action;
                                    });
                                }
                                if (r.action) {
                                    reaction.action = {
                                        type: r.action.type
                                    };
                                    if (r.action.destinationId)
                                        reaction.action.destinationId = r.action.destinationId;
                                    if (r.action.navigation)
                                        reaction.action.navigation = r.action.navigation;
                                    if (r.action.transition) {
                                        reaction.action.transition = {
                                            type: r.action.transition.type,
                                            duration: r.action.transition.duration
                                        };
                                    }
                                }
                                return reaction;
                            })
                        });
                    }
                }
                function scanChildReactions(parentNode) {
                    if ("children" in parentNode) {
                        for (const child of parentNode.children) {
                            if ("reactions" in child) {
                                const childReactions = child.reactions;
                                if (childReactions && childReactions.length > 0) {
                                    allReactions.push({
                                        nodeId: child.id,
                                        nodeName: child.name,
                                        nodeType: child.type,
                                        reactions: childReactions.map((r) => {
                                            const reaction = {};
                                            if (r.trigger) {
                                                reaction.trigger = { type: r.trigger.type };
                                                if (r.trigger.delay !== undefined)
                                                    reaction.trigger.delay = r.trigger.delay;
                                            }
                                            if (r.actions) {
                                                reaction.actions = r.actions.map((a) => {
                                                    const action = { type: a.type };
                                                    if (a.destinationId)
                                                        action.destinationId = a.destinationId;
                                                    if (a.navigation)
                                                        action.navigation = a.navigation;
                                                    if (a.transition) {
                                                        action.transition = {
                                                            type: a.transition.type,
                                                            duration: a.transition.duration
                                                        };
                                                    }
                                                    return action;
                                                });
                                            }
                                            if (r.action) {
                                                reaction.action = { type: r.action.type };
                                                if (r.action.destinationId)
                                                    reaction.action.destinationId = r.action.destinationId;
                                                if (r.action.navigation)
                                                    reaction.action.navigation = r.action.navigation;
                                            }
                                            return reaction;
                                        })
                                    });
                                }
                            }
                            scanChildReactions(child);
                        }
                    }
                }
                scanChildReactions(node);
            }
            sendProgressUpdate("Found " + allReactions.length + " nodes with reactions");
            return { count: allReactions.length, reactions: allReactions };
        }
        case "set_default_connector": {
            sendProgressUpdate("Setting default connector...");
            const connectorId = params === null || params === void 0 ? void 0 : params.connectorId;
            if (connectorId) {
                const cNode = await figma.getNodeByIdAsync(connectorId);
                if (!cNode)
                    throw new Error(`Connector node not found: ${connectorId}`);
                if (cNode.type !== "CONNECTOR")
                    throw new Error(`Node is not a connector: ${connectorId}`);
                await figma.clientStorage.setAsync("defaultConnectorId", connectorId);
                return { success: true, message: `Default connector set to: ${connectorId}`, connectorId };
            }
            const existingId = await figma.clientStorage.getAsync("defaultConnectorId");
            if (existingId) {
                const existing = await figma.getNodeByIdAsync(existingId);
                if (existing && existing.type === "CONNECTOR") {
                    return { success: true, message: `Default connector already set: ${existingId}`, connectorId: existingId, exists: true };
                }
            }
            const pageConnectors = figma.currentPage.findAllWithCriteria({ types: ["CONNECTOR"] });
            if (pageConnectors && pageConnectors.length > 0) {
                const autoId = pageConnectors[0].id;
                await figma.clientStorage.setAsync("defaultConnectorId", autoId);
                return { success: true, message: `Auto-found connector: ${autoId}`, connectorId: autoId, autoSelected: true };
            }
            throw new Error("No connector found. Create a connector in Figma first or specify a connectorId.");
        }
        case "create_connections": {
            sendProgressUpdate("Creating connections...");
            const connections = params.connections || params.items || [];
            if (connections.length > 0) {
                const defaultConnectorId = await figma.clientStorage.getAsync("defaultConnectorId");
                if (!defaultConnectorId) {
                    throw new Error("No default connector set. Run set_default_connector first, or create a connector in FigJam and paste it to your page.");
                }
                const defaultConnector = await figma.getNodeByIdAsync(defaultConnectorId);
                if (!defaultConnector || defaultConnector.type !== "CONNECTOR") {
                    throw new Error("Default connector no longer exists. Run set_default_connector again.");
                }
                const results = [];
                for (let i = 0; i < connections.length; i++) {
                    sendProgressUpdate("Creating connection " + (i + 1) + " of " + connections.length + "...", Math.round(((i + 1) / connections.length) * 100));
                    const conn = connections[i];
                    const startId = conn.startNodeId || conn.fromId || conn.from;
                    const endId = conn.endNodeId || conn.toId || conn.to;
                    const text = conn.text || conn.label;
                    if (!startId || !endId) {
                        results.push({ startNodeId: startId, endNodeId: endId, success: false, error: "Missing start or end node ID" });
                        continue;
                    }
                    try {
                        const startNode = await figma.getNodeByIdAsync(startId);
                        if (!startNode)
                            throw new Error(`Start node not found: ${startId}`);
                        const endNode = await figma.getNodeByIdAsync(endId);
                        if (!endNode)
                            throw new Error(`End node not found: ${endId}`);
                        const cloned = defaultConnector.clone();
                        cloned.name = `TTF_Connector/${startId}/${endId}`;
                        cloned.connectorStart = { endpointNodeId: startId, magnet: "AUTO" };
                        cloned.connectorEnd = { endpointNodeId: endId, magnet: "AUTO" };
                        if (text) {
                            try {
                                await figma.loadFontAsync({ family: "Inter", style: "Regular" });
                                cloned.text.characters = text;
                            }
                            catch (e) { /* font or text error, skip */ }
                        }
                        results.push({ id: cloned.id, startNodeId: startId, endNodeId: endId, text: text || "", success: true });
                    }
                    catch (e) {
                        results.push({ startNodeId: startId, endNodeId: endId, success: false, error: e.message });
                    }
                }
                return { success: true, count: results.length, connections: results };
            }
            const selection = figma.currentPage.selection;
            if (selection.length === 0) {
                throw new Error("No nodes selected and no connections array provided.");
            }
            const reactionsMap = [];
            for (const node of selection) {
                if ("reactions" in node) {
                    const reactions = node.reactions;
                    if (reactions) {
                        for (const r of reactions) {
                            const actions = r.actions || (r.action ? [r.action] : []);
                            for (const action of actions) {
                                if (action.destinationId) {
                                    reactionsMap.push({
                                        fromId: node.id,
                                        fromName: node.name,
                                        toId: action.destinationId,
                                        triggerType: r.trigger ? r.trigger.type : "UNKNOWN",
                                        actionType: action.type
                                    });
                                }
                            }
                        }
                    }
                }
                function scanChildConnections(parentNode) {
                    if ("children" in parentNode) {
                        for (const child of parentNode.children) {
                            if ("reactions" in child) {
                                const childReactions = child.reactions;
                                if (childReactions) {
                                    for (const r of childReactions) {
                                        const actions = r.actions || (r.action ? [r.action] : []);
                                        for (const action of actions) {
                                            if (action.destinationId) {
                                                reactionsMap.push({
                                                    fromId: child.id,
                                                    fromName: child.name,
                                                    toId: action.destinationId,
                                                    triggerType: r.trigger ? r.trigger.type : "UNKNOWN",
                                                    actionType: action.type
                                                });
                                            }
                                        }
                                    }
                                }
                            }
                            scanChildConnections(child);
                        }
                    }
                }
                scanChildConnections(node);
            }
            if (reactionsMap.length === 0) {
                return { count: 0, message: "No prototype reactions found in the selection.", results: [] };
            }
            const savedStyle = await figma.clientStorage.getAsync("defaultConnectorStyle");
            const results = [];
            for (let i = 0; i < reactionsMap.length; i++) {
                sendProgressUpdate("Creating connection " + (i + 1) + " of " + reactionsMap.length + "...", Math.round(((i + 1) / reactionsMap.length) * 100));
                const r = reactionsMap[i];
                try {
                    const connector = figma.createConnector();
                    connector.connectorStart = {
                        endpointNodeId: r.fromId,
                        magnet: "AUTO"
                    };
                    connector.connectorEnd = {
                        endpointNodeId: r.toId,
                        magnet: "AUTO"
                    };
                    if (savedStyle) {
                        if (savedStyle.strokeWeight)
                            connector.strokeWeight = savedStyle.strokeWeight;
                        if (savedStyle.strokes)
                            connector.strokes = savedStyle.strokes;
                        if (savedStyle.connectorLineType)
                            connector.connectorLineType = savedStyle.connectorLineType;
                    }
                    const label = r.triggerType + " → " + r.actionType;
                    try {
                        await figma.loadFontAsync({ family: "Inter", style: "Regular" });
                        connector.text.characters = label;
                    }
                    catch (e) { /* font load failed for label */ }
                    results.push({
                        id: connector.id,
                        fromId: r.fromId,
                        fromName: r.fromName,
                        toId: r.toId,
                        trigger: r.triggerType,
                        action: r.actionType,
                        success: true
                    });
                }
                catch (e) {
                    results.push({
                        fromId: r.fromId,
                        toId: r.toId,
                        success: false,
                        error: e.message
                    });
                }
            }
            sendProgressUpdate("Created " + results.filter((r) => r.success).length + " connections");
            return { count: results.length, results: results };
        }
        // ═══════════════════════════════════════════════════════════════
        //  FOCUS & SELECTION
        // ═══════════════════════════════════════════════════════════════
        case "set_focus": {
            const nodeId = params.nodeId || params.node_id || params.id;
            if (!nodeId)
                throw new Error("Missing required parameter: nodeId");
            sendProgressUpdate("Focusing on node...");
            const node = await figma.getNodeByIdAsync(nodeId);
            if (!node)
                throw new Error("Node not found: " + nodeId);
            const sceneNode = node;
            figma.currentPage.selection = [sceneNode];
            figma.viewport.scrollAndZoomIntoView([sceneNode]);
            return {
                id: sceneNode.id,
                name: sceneNode.name,
                type: sceneNode.type,
                focused: true
            };
        }
        case "set_selections": {
            const nodeIds = params.nodeIds || params.node_ids || params.ids || [];
            if (!nodeIds || nodeIds.length === 0)
                throw new Error("Missing required parameter: nodeIds");
            sendProgressUpdate("Setting selection...");
            const nodes = [];
            const errors = [];
            for (const id of nodeIds) {
                const node = await figma.getNodeByIdAsync(id);
                if (!node) {
                    errors.push({ id: id, error: "Node not found" });
                    continue;
                }
                nodes.push(node);
            }
            figma.currentPage.selection = nodes;
            if (nodes.length > 0) {
                figma.viewport.scrollAndZoomIntoView(nodes);
            }
            return {
                selectedCount: nodes.length,
                selected: nodes.map((n) => ({ id: n.id, name: n.name, type: n.type })),
                errors: errors.length > 0 ? errors : undefined
            };
        }
        // ═══════════════════════════════════════════════════════════════
        //  DEFAULT
        // ═══════════════════════════════════════════════════════════════
        default:
            throw new Error("Unknown command: " + command);
    }
}

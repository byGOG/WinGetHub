const paths = {
 folder:"M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18",
 download:"M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
 install:"M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
 search:"M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
 refresh:"M20 5v5h-5 M4 19v-5h5 M20 10a8 8 0 0 0-15-2 M4 14a8 8 0 0 0 15 2",
 shield:"M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-5",
 settings:"M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
 info:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 7.5v.3",
 external:"M14 4h6v6 M20 4L10 14 M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5",
 trash:"M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
 play:"M6 4l14 8-14 8z", close:"M6 6l12 12M6 18L18 6",
 terminal:"M4 5h16v14H4zM8 9l3 3-3 3m5 0h3",
 lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
 grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 list:"M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11",
 check:"M4 12l5 5L20 6", arrow:"M5 12h14m-6-6 6 6-6 6",
 globe:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
 plug:"M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5",
 chat:"M4 5h16v11H9l-5 4zM8 10h.01M12 10h.01M16 10h.01",
 briefcase:"M3 8h18v11H3zM8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2",
 media:"M4 5h16v14H4zM10 9l5 3-5 3z",
 code:"M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14",
 sparkles:"M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 3v3M17.5 4.5h3M5 16v3M3.5 17.5h3",
 cpu:"M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4",
 network:"M12 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4M5 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4M19 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4M12 9v4M5 17l6.5-4M19 17l-6.5-4",
 phone:"M7 3h10v18H7zM10 18h4",
 wrench:"M14.7 6.3a4 4 0 0 0-5 5L4 17l3 3 5.7-5.7a4 4 0 0 0 5-5l-2.5 2.5-3-3z",
 eye:"M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
 gamepad:"M7 8h10a4 4 0 0 1 4 4l-1 4a2 2 0 0 1-3.5 1L14 15h-4l-2.5 2A2 2 0 0 1 4 16l-1-4a4 4 0 0 1 4-4zM8 10v4M6 12h4M15 11h.01M17 13h.01",
 cube:"M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9",
 archive:"M3 5h18v4H3zM5 9h14v11H5zM10 13h4",
 activity:"M3 12h4l2-6 4 12 2-6h6",
 film:"M3 5h18v14H3zM7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4",
 bolt:"M13 2L4 14h7l-1 8 9-12h-7z",
 history:"M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2"
};
export type IconName=keyof typeof paths;
export function glyph(name:IconName) {
 const ns="http://www.w3.org/2000/svg";
 const svg=document.createElementNS(ns,"svg");
 for(const [key,value] of Object.entries({viewBox:"0 0 24 24",width:"18",height:"18",fill:"none",stroke:"currentColor","stroke-width":"1.7","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))svg.setAttribute(key,value);
 const path=document.createElementNS(ns,"path");path.setAttribute("d",paths[name]);svg.append(path);return svg;
}

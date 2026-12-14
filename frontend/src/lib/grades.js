/** Water quality grades, best first. Must match STP_GRADES in app.py. */
export const GRADES = ["Platinum", "Gold", "Silver", "General"];
export const isGrade = (g) => GRADES.includes(g);

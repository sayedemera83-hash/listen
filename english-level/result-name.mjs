// The typed name is a student-supplied label, never an authentication identity.
export function resultStudentName(row){return row.v===3&&typeof row.studentName==='string'&&row.studentName.trim()?row.studentName.trim():typeof row.name==='string'?row.name:'';}

import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { Book, BookIssue, School, Student, Teacher } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { LibraryManager, type IssueRow } from '@/components/admin/library-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Library' };

export default async function LibraryPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [books, issues, students, teachers, school] = await Promise.all([
    Book.find({ schoolId, isDeleted: false }).sort({ title: 1 }).lean(),
    BookIssue.find({ schoolId, isDeleted: false }).populate('bookId', 'title').sort({ createdAt: -1 }).limit(500).lean(),
    Student.find({ schoolId, isDeleted: false, status: 'active' })
      .select('firstName lastName admissionNo')
      .sort({ firstName: 1 })
      .lean(),
    Teacher.find({ schoolId, isDeleted: false, status: 'active' }).select('firstName lastName').lean(),
    School.findById(schoolId).lean(),
  ]);

  const bookRows = books.map((book) => ({
    _id: String(book._id),
    title: book.title,
    author: book.author ?? '',
    isbn: book.isbn ?? '',
    category: book.category ?? 'General',
    publisher: book.publisher ?? '',
    copiesTotal: book.copiesTotal,
    copiesAvailable: book.copiesAvailable,
    shelf: book.shelf ?? '',
    price: book.price,
    isActive: book.isActive,
  }));

  const issueRows: IssueRow[] = issues.map((issue) => ({
    _id: String(issue._id),
    bookTitle: (issue.bookId as unknown as { title?: string })?.title ?? 'Book',
    borrowerName: issue.borrowerName,
    borrowerType: issue.borrowerType,
    issueDate: new Date(issue.issueDate).toISOString(),
    dueDate: new Date(issue.dueDate).toISOString(),
    status: issue.status,
    fine: issue.fine,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Library"
        description="Catalogue books, issue copies and track returns and fines."
      />
      <LibraryManager
        books={plain(bookRows)}
        issues={plain(issueRows)}
        students={students.map((s) => ({
          value: String(s._id),
          label: `${s.firstName} ${s.lastName ?? ''}`.trim() + ` (${s.admissionNo})`,
        }))}
        teachers={teachers.map((t) => ({ value: String(t._id), label: `${t.firstName} ${t.lastName ?? ''}`.trim() }))}
        currency={school?.settings?.currency ?? 'PKR'}
      />
    </div>
  );
}

import { requireRole } from '@/lib/session';
import { connectDB } from '@/lib/db';
import { HostelRoom, Route, Vehicle } from '@/models';
import { PageHeader } from '@/components/ui/states';
import { TransportManager } from '@/components/admin/transport-manager';
import { plain } from '@/lib/serialize';

export const metadata = { title: 'Transport & hostel' };

export default async function TransportPage() {
  const user = await requireRole(['admin', 'accountant', 'receptionist']);
  await connectDB();
  if (!user.schoolId) return null;
  const schoolId = user.schoolId;

  const [routes, vehicles, rooms] = await Promise.all([
    Route.find({ schoolId, isDeleted: false }).populate('vehicleId', 'number model').sort({ name: 1 }).lean(),
    Vehicle.find({ schoolId, isDeleted: false }).sort({ number: 1 }).lean(),
    HostelRoom.find({ schoolId, isDeleted: false }).sort({ block: 1, roomNo: 1 }).lean(),
  ]);

  const vehicleNames = new Map(
    vehicles.map((v) => [String(v._id), `${v.number}${v.model ? ` (${v.model})` : ''}`])
  );

  const routeRows = routes.map((route) => {
    const vehicle = route.vehicleId as unknown as { _id?: string; number?: string; model?: string } | null;
    return {
      _id: String(route._id),
      name: route.name,
      vehicleId: vehicle ? String(vehicle._id ?? route.vehicleId) : '',
      vehicleLabel: vehicle?.number
        ? `${vehicle.number}${vehicle.model ? ` (${vehicle.model})` : ''}`
        : vehicleNames.get(String(route.vehicleId)) ?? '—',
      driverName: route.driverName ?? '',
      driverPhone: route.driverPhone ?? '',
      monthlyFee: route.monthlyFee ?? 0,
      isActive: Boolean(route.isActive),
      stops: route.stops ?? [],
      stopLabels: (route.stops ?? []).map((stop) => stop.name),
    };
  });

  const vehicleRows = vehicles.map((vehicle) => ({
    _id: String(vehicle._id),
    number: vehicle.number,
    model: vehicle.model ?? '',
    capacity: vehicle.capacity ?? 0,
    driverName: vehicle.driverName ?? '',
    driverPhone: vehicle.driverPhone ?? '',
    conductorName: vehicle.conductorName ?? '',
    insuranceExpiry: vehicle.insuranceExpiry ? new Date(vehicle.insuranceExpiry).toISOString() : '',
    status: vehicle.status,
  }));

  const roomRows = rooms.map((room) => ({
    _id: String(room._id),
    roomNo: room.roomNo,
    block: room.block ?? '',
    floor: room.floor ?? 0,
    capacity: room.capacity ?? 0,
    monthlyFee: room.monthlyFee ?? 0,
    warden: room.warden ?? '',
    occupants: (room.occupants ?? []).map((id) => String(id)),
    occupancy: `${(room.occupants ?? []).length}/${room.capacity ?? 0}`,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transport & hostel"
        description="Manage bus routes, the vehicle fleet and hostel room allocation."
      />
      <TransportManager routes={plain(routeRows)} vehicles={plain(vehicleRows)} rooms={plain(roomRows)} />
    </div>
  );
}

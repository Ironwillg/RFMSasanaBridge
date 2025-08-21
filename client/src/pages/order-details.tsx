import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
// import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeft, 
  MapPin, 
  Clock, 
  User, 
  Building, 
  Phone, 
  Mail,
  Calendar,
  Wrench,
  Users,
  FileText,
  ExternalLink
} from "lucide-react";

interface OrderDetailsProps {
  params: {
    orderId: string;
  };
}

export default function OrderDetails({ params }: OrderDetailsProps) {
  const [, setLocation] = useLocation();
  const orderId = params.orderId;

  // Fetch order details with all related information
  const { data: orderData, isLoading, error } = useQuery({
    queryKey: ['/api/orders', orderId],
    queryFn: () => 
      fetch(`/api/orders/${orderId}`)
        .then(res => {
          if (!res.ok) throw new Error('Order not found');
          return res.json();
        }),
    enabled: !!orderId,
  });

  if (isLoading) {
    return (
      <div className="container mx-auto py-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading order details...</div>
        </div>
      </div>
    );
  }

  if (error || !orderData) {
    return (
      <div className="container mx-auto py-6">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-4">Order Not Found</h2>
          <p className="text-gray-600 mb-4">The order {orderId} could not be found.</p>
          <Button onClick={() => setLocation('/')} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const { order, subdivision, contacts, parsedOrder } = orderData;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'Not scheduled';
    const date = new Date(dateStr.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'));
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return '';
    const time = timeStr.substring(0, 5); // HH:MM format
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const createGoogleMapsUrl = (address: string, city: string, state: string, zip: string) => {
    const fullAddress = `${address}, ${city}, ${state} ${zip}`;
    return `https://maps.google.com/maps?q=${encodeURIComponent(fullAddress)}`;
  };

  return (
    <div className="container mx-auto py-4 px-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Button onClick={() => setLocation('/')} variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Order Details</h1>
            <p className="text-gray-600">Complete information for order {orderId}</p>
          </div>
        </div>
        <Button asChild variant="outline">
          <a 
            href={`https://app.rfms.online/#/rfmsorder/${orderId}/order?isquote=false`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Open in RFMS
          </a>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Order Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Order Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="font-medium text-gray-700">Order Number</label>
              <p className="text-lg font-mono text-blue-600">{orderId}</p>
            </div>
            <div>
              <label className="font-medium text-gray-700">Job Name</label>
              <p className="text-gray-900">{order.jobName}</p>
            </div>
            <div>
              <label className="font-medium text-gray-700">Job Status</label>
              <Badge variant={order.jobStatus === 'IN PROGRESS' ? 'default' : 'secondary'}>
                {order.jobStatus}
              </Badge>
            </div>
            {order.customerName && (
              <div>
                <label className="font-medium text-gray-700">Customer</label>
                <p className="text-gray-900">{order.customerName}</p>
              </div>
            )}
            <div>
              <label className="font-medium text-gray-700">Salesperson</label>
              <p className="text-gray-900">{order.salesperson}</p>
            </div>
          </CardContent>
        </Card>

        {/* Schedule Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Schedule Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="font-medium text-gray-700">Scheduled Date</label>
              <p className="text-gray-900">{formatDate(order.scheduledStart)}</p>
              {order.scheduledEnd !== order.scheduledStart && (
                <p className="text-sm text-gray-600">End: {formatDate(order.scheduledEnd)}</p>
              )}
            </div>
            <div>
              <label className="font-medium text-gray-700">Time</label>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-gray-500" />
                <p className="text-gray-900">
                  {formatTime(order.startTime)} - {formatTime(order.endTime)}
                </p>
              </div>
            </div>
            <div>
              <label className="font-medium text-gray-700">Primary Crew</label>
              <p className="text-gray-900">{order.crewName}</p>
            </div>
            {order.secondaryCrewName && (
              <div>
                <label className="font-medium text-gray-700">Secondary Crew</label>
                <p className="text-gray-900">{order.secondaryCrewName}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Location Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Location Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="font-medium text-gray-700">Address</label>
              <div className="space-y-2">
                <p className="text-gray-900">{order.address?.trim()}</p>
                {order.address2 && (
                  <p className="text-gray-900">{order.address2.trim()}</p>
                )}
                <p className="text-gray-900">
                  {[order.city?.trim(), order.state?.trim(), order.zip?.trim()]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
            {(order.address || order.city) && (
              <Button asChild variant="outline" className="w-full">
                <a
                  href={createGoogleMapsUrl(order.address || '', order.city || '', order.state || '', order.zip || '')}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MapPin className="h-4 w-4 mr-2" />
                  View on Google Maps
                </a>
              </Button>
            )}
            {order.phone1 && order.phone1 !== '0000000000' && (
              <div>
                <label className="font-medium text-gray-700">Phone</label>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-gray-500" />
                  <a href={`tel:${order.phone1}`} className="text-blue-600 hover:underline">
                    {order.phone1}
                  </a>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Parsed Order Details */}
        {parsedOrder && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building className="h-5 w-5" />
                Subdivision Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {parsedOrder.subdivision && (
                <div>
                  <label className="font-medium text-gray-700">Subdivision</label>
                  <p className="text-gray-900">{parsedOrder.subdivision.name}</p>
                </div>
              )}
              {parsedOrder.jobType && (
                <div>
                  <label className="font-medium text-gray-700">Job Type</label>
                  <p className="text-gray-900">{parsedOrder.jobType.name}</p>
                </div>
              )}
              {parsedOrder.lotNumber && (
                <div>
                  <label className="font-medium text-gray-700">Lot Number</label>
                  <p className="text-gray-900">{parsedOrder.lotNumber}</p>
                </div>
              )}
              {parsedOrder.confidence && (
                <div>
                  <label className="font-medium text-gray-700">Parse Confidence</label>
                  <Badge variant={parsedOrder.confidence > 0.8 ? 'default' : 'secondary'}>
                    {Math.round(parsedOrder.confidence * 100)}%
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Construction Manager & Trade Contacts */}
        {(subdivision || contacts?.length > 0) && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Project Team
              </CardTitle>
            </CardHeader>
            <CardContent>
              {subdivision && (
                <div className="mb-6">
                  <h3 className="font-semibold text-gray-900 mb-4">Subdivision: {subdivision.name}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Construction Managers */}
                    {[
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm1Id), label: "Finish CM", color: "blue" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm2Id), label: "Framing CM", color: "blue" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm3Id), label: "CM3", color: "blue" }
                    ].map(({ contact, label, color }) => {
                      if (!contact) return null;
                      return (
                        <div key={label} className="border rounded-lg p-3">
                          <Badge variant="secondary" className={`bg-${color}-100 text-${color}-800 mb-2`}>
                            {label}
                          </Badge>
                          <div className="space-y-1">
                            <p className="font-medium text-gray-900">{contact.name}</p>
                            <p className="text-sm text-gray-600">{contact.title}</p>
                            {contact.phone && (
                              <div className="flex items-center gap-1 text-sm text-gray-600">
                                <Phone className="h-3 w-3" />
                                <a href={`tel:${contact.phone}`} className="text-blue-600 hover:underline">
                                  {contact.phone}
                                </a>
                              </div>
                            )}
                            {contact.email && (
                              <div className="flex items-center gap-1 text-sm text-gray-600">
                                <Mail className="h-3 w-3" />
                                <a href={`mailto:${contact.email}`} className="text-blue-600 hover:underline">
                                  {contact.email}
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Trade Contacts */}
                    {[
                      { contact: contacts?.find((c: any) => c.id === subdivision.concreteContactId), label: "Concrete", color: "green" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.framingContactId), label: "Framing", color: "green" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.drywallContactId), label: "Drywall", color: "green" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.plumbingContactId), label: "Plumber", color: "green" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.hvacContactId), label: "HVAC", color: "green" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.prewalkTechnicianId), label: "Prewalk Tech", color: "purple" }
                    ].map(({ contact, label, color }) => {
                      if (!contact) return null;
                      return (
                        <div key={label} className="border rounded-lg p-3">
                          <Badge variant="secondary" className={`bg-${color}-100 text-${color}-800 mb-2`}>
                            {label}
                          </Badge>
                          <div className="space-y-1">
                            <p className="font-medium text-gray-900">{contact.name}</p>
                            <p className="text-sm text-gray-600">{contact.title}</p>
                            {contact.phone && (
                              <div className="flex items-center gap-1 text-sm text-gray-600">
                                <Phone className="h-3 w-3" />
                                <a href={`tel:${contact.phone}`} className="text-blue-600 hover:underline">
                                  {contact.phone}
                                </a>
                              </div>
                            )}
                            {contact.email && (
                              <div className="flex items-center gap-1 text-sm text-gray-600">
                                <Mail className="h-3 w-3" />
                                <a href={`mailto:${contact.email}`} className="text-blue-600 hover:underline">
                                  {contact.email}
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
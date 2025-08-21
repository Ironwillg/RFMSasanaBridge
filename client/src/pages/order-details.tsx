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
  ExternalLink,
  Search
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
    <div className="max-w-full mx-auto py-1 px-2">
      {/* Ultra Compact Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Button onClick={() => setLocation('/')} variant="outline" size="sm" className="px-2 py-1 h-6 text-xs">
            <ArrowLeft className="h-3 w-3 mr-1" />
            Back
          </Button>
          <div>
            <h1 className="text-sm font-bold text-gray-900">Order Details - {orderId}</h1>
          </div>
        </div>
        <Button asChild variant="outline" size="sm" className="px-2 py-1 h-6 text-xs">
          <a 
            href={`https://app.rfms.online/#/rfmsorder/${orderId}/order?isquote=false`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1"
          >
            <ExternalLink className="h-2 w-2" />
            RFMS
          </a>
        </Button>
      </div>

      {/* Three Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-2">
        
        {/* LEFT COLUMN - Basic Order Info */}
        <Card className="p-2">
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileText className="h-3 w-3" />
              Order Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            <div>
              <label className="text-xs font-medium text-gray-700">Job Name</label>
              <p className="text-xs text-gray-900">{order.jobName}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700">Status</label>
              <Badge variant={order.jobStatus === 'IN PROGRESS' ? 'default' : 'secondary'} className="text-xs h-4">
                {order.jobStatus}
              </Badge>
            </div>
            {order.customerName && (
              <div>
                <label className="text-xs font-medium text-gray-700">Customer</label>
                <p className="text-xs text-gray-900">{order.customerName}</p>
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-gray-700">Salesperson</label>
              <p className="text-xs text-gray-900">{order.salesperson}</p>
            </div>
            
            {/* Schedule in same column */}
            <div className="border-t pt-2 mt-2">
              <div className="flex items-center gap-1 mb-1">
                <Calendar className="h-3 w-3" />
                <label className="text-xs font-semibold text-gray-700">Schedule</label>
              </div>
              <div className="space-y-1">
                <div>
                  <label className="text-xs font-medium text-gray-700">Date</label>
                  <p className="text-xs text-gray-900">{formatDate(order.scheduledStart)}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Time</label>
                  <div className="flex items-center gap-1">
                    <Clock className="h-2 w-2 text-gray-500" />
                    <p className="text-xs text-gray-900">
                      {formatTime(order.startTime)} - {formatTime(order.endTime)}
                    </p>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Primary Crew</label>
                  <p className="text-xs text-gray-900">{order.crewName}</p>
                </div>
                {order.secondaryCrewName && (
                  <div>
                    <label className="text-xs font-medium text-gray-700">Secondary Crew</label>
                    <p className="text-xs text-gray-900">{order.secondaryCrewName}</p>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* MIDDLE COLUMN - Location & Parsed Info */}
        <Card className="p-2">
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <MapPin className="h-3 w-3" />
              Location & Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            {/* Location */}
            <div>
              <label className="text-xs font-medium text-gray-700">Address</label>
              <a
                href={createGoogleMapsUrl(order.address, order.city, order.state, order.ZIP)}
                target="_blank"
                rel="noopener noreferrer"
                className="block hover:bg-gray-50 p-1 rounded transition-colors"
              >
                <div className="text-xs">
                  <p className="text-gray-900">{order.address?.trim()}</p>
                  <p className="text-gray-600">
                    {[order.city?.trim(), order.state?.trim(), order.ZIP?.trim()]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  <p className="text-blue-600 text-xs">Click for maps</p>
                </div>
              </a>
            </div>
            
            {order.phone1 && order.phone1 !== '0000000000' && (
              <div>
                <label className="text-xs font-medium text-gray-700">Phone</label>
                <div className="flex items-center gap-1">
                  <Phone className="h-2 w-2 text-gray-500" />
                  <a href={`tel:${order.phone1}`} className="text-xs text-blue-600 hover:underline">
                    {order.phone1}
                  </a>
                </div>
              </div>
            )}

            {/* Parsed Information */}
            {parsedOrder && (
              <div className="border-t pt-2 mt-2">
                <div className="flex items-center gap-1 mb-1">
                  <Search className="h-3 w-3" />
                  <label className="text-xs font-semibold text-gray-700">Parsed Details</label>
                </div>
                <div className="space-y-1">
                  {parsedOrder.subdivision && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Subdivision</label>
                      <p className="text-xs text-gray-900">{parsedOrder.subdivision.name}</p>
                    </div>
                  )}
                  {parsedOrder.jobType && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Job Type</label>
                      <p className="text-xs text-gray-900">{parsedOrder.jobType.name}</p>
                    </div>
                  )}
                  {parsedOrder.lotNumber && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Lot Number</label>
                      <p className="text-xs text-gray-900">{parsedOrder.lotNumber}</p>
                    </div>
                  )}
                  {parsedOrder.confidence && (
                    <div>
                      <label className="text-xs font-medium text-gray-700">Confidence</label>
                      <Badge variant={parsedOrder.confidence > 0.8 ? 'default' : 'secondary'} className="text-xs h-4">
                        {Math.round(parsedOrder.confidence * 100)}%
                      </Badge>
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT COLUMN - Project Team */}
        <Card className="p-2">
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Users className="h-3 w-3" />
              Project Team
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {subdivision && (
              <div>
                <h3 className="text-xs font-semibold text-gray-900 mb-2">{subdivision.name}</h3>
                
                {/* Construction Managers - Ultra Compact */}
                <div className="mb-2">
                  <label className="text-xs font-medium text-gray-700 block mb-1">CMs</label>
                  <div className="space-y-1">
                    {[
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm1Id), label: "Finish", color: "blue" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm2Id), label: "Frame", color: "blue" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.currentCm3Id), label: "CM3", color: "blue" }
                    ].map(({ contact, label, color }) => {
                      if (!contact) return null;
                      return (
                        <div key={label} className="flex items-center gap-1 p-1 bg-blue-50 rounded border">
                          <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs h-4 px-1">
                            {label}
                          </Badge>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-gray-900 truncate">{contact.name}</p>
                            {contact.phone && (
                              <a href={`tel:${contact.phone}`} className="text-xs text-blue-600 hover:underline">
                                {contact.phone}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                
                {/* Trades - Ultra Compact */}
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Trades</label>
                  <div className="space-y-1">
                    {[
                      { contact: contacts?.find((c: any) => c.id === subdivision.concreteContactId), label: "Concrete" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.framingContactId), label: "Frame" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.drywallContactId), label: "Drywall" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.plumbingContactId), label: "Plumb" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.hvacContactId), label: "HVAC" },
                      { contact: contacts?.find((c: any) => c.id === subdivision.prewalkTechnicianId), label: "Prewalk" }
                    ].map(({ contact, label }) => {
                      if (!contact) return null;
                      return (
                        <div key={label} className="flex items-center gap-1 p-1 bg-green-50 rounded border">
                          <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs h-4 px-1">
                            {label}
                          </Badge>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-gray-900 truncate">{contact.name}</p>
                            {contact.phone && (
                              <a href={`tel:${contact.phone}`} className="text-xs text-blue-600 hover:underline">
                                {contact.phone}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
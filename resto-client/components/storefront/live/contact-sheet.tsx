"use client"

/**
 * Optional guest contact details. Saving is always skippable and only attaches
 * non-sensitive contact fields to the anonymous visitor already on this device.
 */
import * as React from "react"

import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { extractErrorMessage } from "@/lib/api/client"

import { useAttachContact, useGuestProfile } from "./queries"
import { useGuestVisitor } from "./visitor"

export function GuestContactSheet() {
  const { visitorId } = useGuestVisitor()
  const [open, setOpen] = React.useState(false)
  const profile = useGuestProfile(open ? visitorId : null)
  const attach = useAttachContact()

  const [name, setName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [email, setEmail] = React.useState("")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-xl">
          Contact details
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">
            Save your details? (optional)
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Your visits on this device are already recognised anonymously. Adding a
            name, phone or email helps the restaurant recognise you next time. You
            can skip this.
          </DialogDescription>
        </DialogHeader>

        {profile.data?.known && (
          <p className="rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Welcome back{profile.data.displayName ? ", " + profile.data.displayName : ""} ·{" "}
            {profile.data.loyalty.visits} of {profile.data.loyalty.target} visits
          </p>
        )}

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-contact-name">
              Name
            </label>
            <Input
              id="guest-contact-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-contact-phone">
              Phone
            </label>
            <Input
              id="guest-contact-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="guest-contact-email">
              Email
            </label>
            <Input
              id="guest-contact-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
        </div>

        {attach.isError && (
          <p className="text-xs text-destructive">
            {extractErrorMessage(attach.error)}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            className="rounded-xl"
            onClick={() => setOpen(false)}
          >
            Not now
          </Button>
          <Button
            type="button"
            className="rounded-xl"
            disabled={attach.isPending || !visitorId}
            onClick={() => {
              if (!visitorId) return
              attach.mutate(
                {
                  visitorId,
                  ...(name.trim() ? { name: name.trim() } : {}),
                  ...(phone.trim() ? { phone: phone.trim() } : {}),
                  ...(email.trim() ? { email: email.trim() } : {}),
                },
                {
                  onSuccess: () => {
                    toast.success("Your details are saved.")
                    setOpen(false)
                  },
                },
              )
            }}
          >
            {attach.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

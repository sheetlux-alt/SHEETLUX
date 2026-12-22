-- Payment provider defaults: Cashfree replaced Razorpay.
alter table payments alter column provider set default 'cashfree';
alter table payment_events alter column provider set default 'cashfree';
